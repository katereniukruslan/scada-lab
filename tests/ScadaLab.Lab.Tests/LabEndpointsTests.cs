using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace ScadaLab.Lab.Tests;

/// <summary>The Lab API over HTTP, against a fake turbine that speaks the service port's JSON on a Unix socket.</summary>
public sealed class LabEndpointsTests : IAsyncLifetime
{
    private readonly string _sockets = Directory.CreateTempSubdirectory("lab-").FullName;
    private readonly List<string> _requests = [];
    private WebApplication? _turbine;
    private WebApplication? _lab;
    private HttpClient _http = null!; // set by InitializeAsync before every test

    public async Task InitializeAsync()
    {
        _turbine = await StartTurbineAsync("WTG01");

        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddSingleton(new LabOptions { SocketDirectory = _sockets });
        builder.Services.AddSingleton<TurbineServicePort>();
        _lab = builder.Build();
        _lab.MapLab();
        await _lab.StartAsync();
        var address = _lab.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        _http = new HttpClient { BaseAddress = new Uri(address + "/api/v1/lab/") };
    }

    public async Task DisposeAsync()
    {
        _http.Dispose();
        await _lab!.DisposeAsync();
        await _turbine!.DisposeAsync();
        Directory.Delete(_sockets, recursive: true);
    }

    [Fact]
    public async Task Lists_the_turbines_and_marks_one_that_left_only_its_socket_file()
    {
        await File.WriteAllTextAsync(Path.Combine(_sockets, "WTG02.sock"), "");

        var turbines = await _http.GetFromJsonAsync<List<LabTurbine>>("turbines");

        Assert.Equal([
            new ReachableTurbine("WTG01", 9, new TurbineOverrides(false, null, null)),
            new UnreachableTurbine("WTG02"),
        ], turbines);
    }

    [Fact]
    public async Task Unreachable_state_has_no_placeholder_fields()
    {
        await File.WriteAllTextAsync(Path.Combine(_sockets, "WTG02.sock"), "");
        var list = await _http.GetFromJsonAsync<JsonElement>("turbines");
        Assert.Equal("unreachable", list[1].GetProperty("state").GetString());
        Assert.Equal(["id", "state"], list[1].EnumerateObject().Select(field => field.Name).Order());
    }

    [Fact]
    public async Task Missing_wind_is_never_reported_as_zero()
    {
        await using var missing = await StartTurbineAsync("WTG02", publishWind: false);
        var list = await _http.GetFromJsonAsync<List<LabTurbine>>("turbines");
        Assert.IsType<UnreachableTurbine>(list![1]);
    }

    [Fact]
    public async Task Offline_and_back_reach_the_service_port()
    {
        var off = await _http.PutAsync("turbines/WTG01/offline", null);
        Assert.True(Assert.IsType<ReachableTurbine>(await off.Content.ReadFromJsonAsync<LabTurbine>()).Overrides.Offline);

        var on = await _http.DeleteAsync("turbines/WTG01/offline");
        Assert.False(Assert.IsType<ReachableTurbine>(await on.Content.ReadFromJsonAsync<LabTurbine>()).Overrides.Offline);
        Assert.Equal(["POST /faults/offline", "DELETE /faults/offline"], _requests);
    }

    [Fact]
    public async Task Wind_is_held_and_given_back()
    {
        var held = await _http.PutAsJsonAsync("turbines/WTG01/wind", new { speedMs = 26 });
        var result = Assert.IsType<ReachableTurbine>(await held.Content.ReadFromJsonAsync<LabTurbine>());
        Assert.Equal(9, result.WindSpeedMs);
        Assert.Equal(26, result.Overrides.WindSpeedMs);

        var auto = await _http.DeleteAsync("turbines/WTG01/wind");
        Assert.Null(Assert.IsType<ReachableTurbine>(await auto.Content.ReadFromJsonAsync<LabTurbine>()).Overrides.WindSpeedMs);
    }

    [Fact]
    public async Task Power_is_reduced_and_restored()
    {
        var reduced = await _http.PutAsJsonAsync("turbines/WTG01/power", new { percent = 70 });
        Assert.Equal(70, Assert.IsType<ReachableTurbine>(await reduced.Content.ReadFromJsonAsync<LabTurbine>()).Overrides.PowerPercent);

        var full = await _http.DeleteAsync("turbines/WTG01/power");
        Assert.Null(Assert.IsType<ReachableTurbine>(await full.Content.ReadFromJsonAsync<LabTurbine>()).Overrides.PowerPercent);
        Assert.Equal(["PUT /faults/power", "DELETE /faults/power"], _requests);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(100)]
    [InlineData(131)]
    public async Task A_power_out_of_range_is_400_and_nothing_is_sent(double percent)
    {
        var response = await _http.PutAsJsonAsync("turbines/WTG01/power", new { percent });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_requests);
    }

    [Theory]
    [InlineData("turbines/WTG99/offline")]
    [InlineData("turbines/..%2F..%2Fetc/offline")]   // an id is looked up in the folder, never used as a path
    public async Task An_unknown_turbine_is_404_and_nothing_is_sent(string url)
    {
        var response = await _http.PutAsync(url, null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Empty(_requests);
    }

    [Fact]
    public async Task A_wind_out_of_range_is_400_and_nothing_is_sent()
    {
        var response = await _http.PutAsJsonAsync("turbines/WTG01/wind", new { speedMs = 61 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_requests);
    }

    [Fact]
    public async Task A_request_under_a_foreign_host_name_is_refused()
    {
        // DNS rebinding: a foreign page that points its own name at 127.0.0.1 (ADR-0035).
        using var request = new HttpRequestMessage(HttpMethod.Get, "turbines");
        request.Headers.Host = "evil.example";

        Assert.Equal(HttpStatusCode.BadRequest, (await _http.SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task A_turbine_that_does_not_answer_is_502()
    {
        await File.WriteAllTextAsync(Path.Combine(_sockets, "WTG02.sock"), "");

        var response = await _http.PutAsync("turbines/WTG02/offline", null);

        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
    }

    private async Task<WebApplication> StartTurbineAsync(string id, bool publishWind = true)
    {
        var offline = false;
        double? held = null;
        double? powerPercent = null;
        object State() => new { id, windSpeedMs = 9.0, windHeldMs = held, faults = new { frozen = false, offline, powerPercent } };
        IResult Change(HttpRequest request, Action change)
        {
            _requests.Add($"{request.Method} {request.Path}");
            change();
            return Results.Ok(new { changed = true, state = State() });
        }

        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.Configuration["AllowedHosts"] = "*"; // the Lab's own appsettings.json lies beside the tests
        builder.WebHost.ConfigureKestrel(k => k.ListenUnixSocket(Path.Combine(_sockets, id + ".sock")));
        var app = builder.Build();
        app.MapGet("/state", () => publishWind ? State() : new { id, windHeldMs = held, faults = new { offline, powerPercent } });
        app.MapPost("/faults/offline", (HttpRequest r) => Change(r, () => offline = true));
        app.MapDelete("/faults/offline", (HttpRequest r) => Change(r, () => offline = false));
        app.MapPut("/wind", (HttpRequest r, WindRequest wind) => Change(r, () => held = wind.SpeedMs));
        app.MapDelete("/wind", (HttpRequest r) => Change(r, () => held = null));
        app.MapPut("/faults/power", (HttpRequest r, PowerRequest power) => Change(r, () => powerPercent = power.Percent));
        app.MapDelete("/faults/power", (HttpRequest r) => Change(r, () => powerPercent = null));
        await app.StartAsync();
        return app;
    }
}
