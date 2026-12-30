using System.Net;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Runtime.CompilerServices;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Acquisition;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.Tests;

/// <summary>
/// The module as the server starts it, over the network: settings, the workers with a real clock, the file, HTTP and the hub.
/// </summary>
public sealed class AlarmWatchingTests
{
    private static readonly TimeSpan Patience = TimeSpan.FromSeconds(15);

    [Fact]
    public async Task An_alarm_is_listed_acknowledged_sent_to_the_hub_and_logged()
    {
        var folder = Directory.CreateTempSubdirectory("scada-lab-watching-");
        using var deadline = new CancellationTokenSource(Patience);
        await using (var app = Build(Path.Combine(folder.FullName, "data", "alarms.db")))
        {
            await app.StartAsync(deadline.Token);
            var address = new Uri(app.Urls.Single());
            using var http = new HttpClient { BaseAddress = address };
            using var hub = await ConnectAsync(address, deadline.Token);

            var list = await ListAsync(http, deadline.Token);
            var alarm = Assert.Single(list.GetProperty("alarms").EnumerateArray());
            Assert.Equal(("AboveMaximum", "Unacknowledged"), (alarm.GetProperty("condition").GetString(), alarm.GetProperty("state").GetString()));

            var acknowledged = await http.PostAsJsonAsync("/api/v1/alarms/WTG05.OverPower/acknowledge", new { number = 1 }, deadline.Token);
            Assert.Equal(HttpStatusCode.NoContent, acknowledged.StatusCode);
            await ReceiveAsync(hub, "\"state\":\"Acknowledged\"", deadline.Token);

            string log;
            do // The line "Raised" may have its own message.
            {
                await ReceiveAsync(hub, "\"target\":\"AlarmLogWritten\"", deadline.Token);
                log = await http.GetStringAsync("/api/v1/alarms/log", deadline.Token);
            }
            while (!log.Contains("\"transition\":\"Acknowledged\"", StringComparison.Ordinal));

            var lines = JsonDocument.Parse(log).RootElement.GetProperty("lines").EnumerateArray()
                .ToDictionary(l => l.GetProperty("transition").GetString()!, l => l.GetProperty("user").GetString());
            Assert.Equal("Anna Nowak", lines["Acknowledged"]);
            Assert.Null(lines["Raised"]); // Nobody did that.

            await app.StopAsync(deadline.Token);
        }

        SqliteConnection.ClearAllPools(); // Lets go of the file.
        folder.Delete(recursive: true);
    }

    private static WebApplication Build(string file)
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Configuration
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", "appsettings.Farm.json"))
            .AddInMemoryCollection([new("Operations:Alarms:File", file), new("urls", "http://127.0.0.1:0")]);
        builder.Services.AddSingleton<ITagValues, OneTurbineAboveMaximum>().AddSingleton<ICalculatedTags, Nowhere>()
            .AddPlantStructure(builder.Configuration).AddOperations(builder.Configuration).AddAlarmWatching();
        // As in the host: enums travel as their names.
        builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        builder.Services.AddSignalR().AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        builder.Services.AddAuthorizationBuilder() // Who may what is the matter of ScadaLab.Access: here everybody may.
            .AddPolicy("plant.read", policy => policy.RequireAssertion(_ => true))
            .AddPolicy("alarms.acknowledge", policy => policy.RequireAssertion(_ => true));
        var app = builder.Build();
        app.Use((context, next) =>
        {
            context.User = new(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, "1"), new(ClaimTypes.Name, "Anna Nowak")], "test"));
            return next(context);
        });
        app.MapAlarms();
        return app;
    }

    private static async Task<JsonElement> ListAsync(HttpClient http, CancellationToken cancellationToken)
    {
        while (true)
        {
            using var response = await http.GetAsync("/api/v1/alarms", cancellationToken);
            if (response.IsSuccessStatusCode) return await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);

            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode); // Before the first look.
            await Task.Delay(50, cancellationToken);
        }
    }

    // The SignalR JSON protocol by hand, as in scripts/hub-watch.mjs: no client package for one message.
    private static async Task<ClientWebSocket> ConnectAsync(Uri address, CancellationToken cancellationToken)
    {
        var socket = new ClientWebSocket();
        await socket.ConnectAsync(new UriBuilder(address) { Scheme = "ws", Path = "/hubs/alarms" }.Uri, cancellationToken);
        var handshake = Encoding.UTF8.GetBytes("{\"protocol\":\"json\",\"version\":1}\u001e");
        await socket.SendAsync(handshake, WebSocketMessageType.Text, endOfMessage: true, cancellationToken);
        await ReceiveAsync(socket, "{}", cancellationToken);
        return socket;
    }

    private static async Task ReceiveAsync(ClientWebSocket socket, string expected, CancellationToken cancellationToken)
    {
        var received = new StringBuilder();
        var buffer = new byte[4096];
        while (!received.ToString().Contains(expected, StringComparison.Ordinal))
        {
            var result = await socket.ReceiveAsync(buffer, cancellationToken);
            received.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
        }
    }

    private sealed class OneTurbineAboveMaximum : ITagValues
    {
        public TagSnapshot Snapshot()
        {
            var now = DateTimeOffset.UtcNow;
            TagValue Tag(string name, double value, string unit) => new(name, value, unit, "Gateway", DataQuality.Good, QualityReason.None, now, now);
            return new(1, [Tag("WTG05.ActivePower", 5000, "kW"), Tag("WTG05.OverPower", 2, "")]);
        }

        public async IAsyncEnumerable<IReadOnlyList<TagChange>> Changes(
            TimeSpan window, [EnumeratorCancellation] CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
            yield break;
        }
    }

    private sealed class Nowhere : ICalculatedTags
    {
        public void Set(TagValue value)
        {
        }
    }
}
