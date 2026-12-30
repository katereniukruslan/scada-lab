using System.Net;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access.Tests;

/// <summary>The module as the server starts it, over HTTP; examples L1–L8 and C1–C6 of docs/plan/stage-1.md.</summary>
public sealed class SessionTests : IAsyncLifetime
{
    private const string Password = "correct horse battery";

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-session-");
    private WebApplication _app = null!;
    private HttpClient _http = null!;

    private string DatabaseFile => Path.Combine(_folder.FullName, "data", "access.db");

    private UserDirectory Users => _app.Services.GetRequiredService<UserDirectory>();

    public async Task InitializeAsync()
    {
        await StartAsync();
        Users.Add("anna", "Anna Nowak", Password, [Role.Operator]);
        Users.Add("piotr", "Piotr Lis", Password, [Role.Viewer]);
    }

    public async Task DisposeAsync()
    {
        await StopAsync();
        _folder.Delete(recursive: true);
    }

    [Fact]
    public async Task L1_the_right_password_gives_the_permissions_and_a_cookie_for_the_browser_only()
    {
        using var response = await PostAsync("anna", Password);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await AssertIsAnnaAsync(response);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
        Assert.StartsWith("__host-scada-session=", cookie, StringComparison.Ordinal);
        Assert.All(["httponly", "secure", "samesite=strict", "path=/"], part => Assert.Contains(part, cookie, StringComparison.Ordinal));
    }

    [Fact]
    public async Task L2_a_wrong_password_and_an_unknown_login_get_the_same_answer_and_leave_a_line()
    {
        using var wrong = await PostAsync("anna", "not the password");
        using var unknown = await PostAsync(Password, Password); // The password typed into the wrong field.

        Assert.Equal((HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized), (wrong.StatusCode, unknown.StatusCode));
        Assert.Equal(await DetailAsync(wrong), await DetailAsync(unknown));
        Assert.False(wrong.Headers.Contains("Set-Cookie"));
        Assert.Equal([("LoginFailed", "Anna Nowak"), ("LoginFailed", null)], AuditSinceUsersAdded());
        Assert.DoesNotContain(Password, ReadFile(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task L3_the_session_is_known_by_its_cookie_only()
    {
        var cookie = await LogInAsync("anna");

        using var mine = await SendAsync(HttpMethod.Get, cookie);
        Assert.Equal(HttpStatusCode.OK, mine.StatusCode);
        await AssertIsAnnaAsync(mine);
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(cookie: null));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync("__Host-scada-session=" + new string('A', 64)));
    }

    // [ACCESS-3]
    [Fact]
    public async Task L4_a_restart_throws_nobody_out()
    {
        var cookie = await LogInAsync("anna");

        await StopAsync();
        await StartAsync();

        Assert.Equal(HttpStatusCode.OK, await StatusAsync(cookie));
    }

    [Fact]
    public async Task L5_after_the_logout_the_old_cookie_is_worth_nothing()
    {
        var cookie = await LogInAsync("anna");

        using var logout = await SendAsync(HttpMethod.Delete, cookie);
        using var again = await SendAsync(HttpMethod.Delete, cookie);

        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (logout.StatusCode, again.StatusCode));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(cookie));
        Assert.Equal([("LoggedIn", "Anna Nowak"), ("LoggedOut", "Anna Nowak")], AuditSinceUsersAdded());
    }

    // [ACCESS-4]
    [Fact]
    public async Task L6_a_disabled_user_is_out_with_the_next_request()
    {
        var cookie = await LogInAsync("anna");

        Users.Disable("anna");

        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(cookie));
    }

    [Fact]
    public async Task L7_the_next_operator_logs_in_over_the_previous_one()
    {
        var anna = await LogInAsync("anna");
        var piotr = await LogInAsync("piotr", over: anna);

        Assert.NotEqual(anna, piotr);
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(anna));
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(piotr));
        Assert.Equal(
            [("LoggedIn", "Anna Nowak"), ("LoggedOut", "Anna Nowak"), ("LoggedIn", "Piotr Lis")],
            AuditSinceUsersAdded());
    }

    [Fact]
    public async Task L7_a_failed_login_leaves_the_present_operator_logged_in()
    {
        var anna = await LogInAsync("anna");

        using var failed = await PostAsync("piotr", "not the password", anna);

        Assert.Equal(HttpStatusCode.Unauthorized, failed.StatusCode);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(anna));
    }

    [Fact]
    public async Task L8_the_file_does_not_have_the_key()
    {
        var cookie = await LogInAsync("anna");

        Assert.DoesNotContain(cookie.Split('=')[1], ReadFile(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_login_without_a_password_is_a_bad_request()
    {
        using var response = await _http.PostAsJsonAsync("/api/v1/session", new { login = "anna", password = (string?)null });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task C1_without_a_session_everything_is_closed()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(null, HttpMethod.Get, "/read"));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(null, HttpMethod.Post, "/act"));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(null, HttpMethod.Post, "/live/negotiate"));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(null, HttpMethod.Get, "/forgotten"));
        await Assert.ThrowsAsync<WebSocketException>(() => OpenHubAsync("x=y"));
    }

    // [ACCESS-2]
    [Fact]
    public async Task C2_a_viewer_reads_and_a_refused_action_is_written_down()
    {
        var piotr = await LogInAsync("piotr");

        Assert.Equal(HttpStatusCode.OK, await StatusAsync(piotr, HttpMethod.Get, "/read"));
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(piotr, HttpMethod.Post, "/act"));

        var line = Users.LastAuditLines(1).Single();
        Assert.Equal((AuditEvent.Refused, "Piotr Lis", "POST /act"), (line.Event, line.UserName, line.Detail));
    }

    [Fact]
    public async Task C3_an_operator_acts() =>
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(await LogInAsync("anna"), HttpMethod.Post, "/act"));

    // [ACCESS-1]
    [Fact]
    public async Task C4_an_endpoint_that_names_no_permission_is_closed_to_everybody() =>
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(await LogInAsync("anna"), HttpMethod.Get, "/forgotten"));

    // [ACCESS-4]
    [Fact]
    public async Task C5_the_open_hub_of_a_disabled_user_is_closed()
    {
        using var anna = await OpenHubAsync(await LogInAsync("anna"));
        using var piotr = await OpenHubAsync(await LogInAsync("piotr"));

        Users.Disable("anna");

        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        var buffer = new byte[1024];
        try
        {
            while ((await anna.ReceiveAsync(buffer, deadline.Token)).MessageType != WebSocketMessageType.Close) { }
        }
        catch (WebSocketException) // Aborted without a goodbye.
        {
        }

        Assert.False(deadline.IsCancellationRequested);
        Assert.Equal(WebSocketState.Open, piotr.State);
    }

    [Fact]
    public async Task C6_without_users_the_login_says_so()
    {
        Users.Disable("anna");
        Users.Disable("piotr");

        using var response = await PostAsync("anna", Password);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // [ACCESS-3]
    [Fact]
    public async Task C7_sessions_that_cannot_be_read_are_not_nobody()
    {
        var cookie = await LogInAsync("anna");
        await using (var file = new SqliteConnection($"Data Source={DatabaseFile}"))
        {
            await file.OpenAsync();
            await using var broken = file.CreateCommand();
            broken.CommandText = "DROP TABLE Sessions";
            await broken.ExecuteNonQueryAsync();
        }

        Assert.Equal(HttpStatusCode.ServiceUnavailable, await StatusAsync(cookie));
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(cookie, HttpMethod.Get, "/read")); // Closed when in doubt.
        Assert.Equal(HttpStatusCode.Unauthorized, await StatusAsync(cookie: null));
    }

    private async Task<ClientWebSocket> OpenHubAsync(string cookie)
    {
        var socket = new ClientWebSocket();
        socket.Options.SetRequestHeader("Cookie", cookie);
        await socket.ConnectAsync(new UriBuilder(_http.BaseAddress!) { Scheme = "ws", Path = "/live" }.Uri, CancellationToken.None);
        await socket.SendAsync("{\"protocol\":\"json\",\"version\":1}\u001e"u8.ToArray(), WebSocketMessageType.Text, true, CancellationToken.None);
        await socket.ReceiveAsync(new byte[1024], CancellationToken.None); // The handshake: the hub knows the connection now.
        return socket;
    }

    private async Task StartAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Configuration.AddInMemoryCollection([new("Access:File", DatabaseFile), new("urls", "http://127.0.0.1:0")]);
        builder.Services.AddAccess(builder.Configuration).AddAccessStorage().AddSignalR();
        _app = builder.Build();
        _app.MapAccess();
        _app.MapGet("/read", () => "read").RequireAuthorization("plant.read");
        _app.MapPost("/act", () => "done").RequireAuthorization("alarms.acknowledge");
        _app.MapGet("/forgotten", () => "nobody thought of a permission");
        _app.MapHub<LiveHub>("/live").RequireAuthorization("plant.read");
        await _app.StartAsync();
        // No cookie jar: it would not send a Secure cookie over plain HTTP, a browser does for localhost.
        _http = new(new SocketsHttpHandler { UseCookies = false }) { BaseAddress = new(_app.Urls.Single()) };
    }

    private async Task StopAsync()
    {
        _http.Dispose();
        await _app.DisposeAsync();
        using var pooled = new SqliteConnection($"Data Source={DatabaseFile}");
        SqliteConnection.ClearPool(pooled); // Lets go of the file.
    }

    private async Task<string> LogInAsync(string login, string? over = null)
    {
        using var response = await PostAsync(login, Password, over);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return response.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
    }

    private Task<HttpResponseMessage> PostAsync(string login, string password, string? cookie = null) =>
        SendAsync(HttpMethod.Post, cookie, JsonContent.Create(new { login, password }));

    private Task<HttpStatusCode> StatusAsync(string? cookie) => StatusAsync(cookie, HttpMethod.Get, "/api/v1/session");

    private async Task<HttpStatusCode> StatusAsync(string? cookie, HttpMethod method, string path)
    {
        using var response = await SendAsync(method, cookie, path: path);
        return response.StatusCode;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpMethod method, string? cookie, HttpContent? content = null, string path = "/api/v1/session")
    {
        using var request = new HttpRequestMessage(method, path) { Content = content };
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        return await _http.SendAsync(request);
    }

    private static async Task AssertIsAnnaAsync(HttpResponseMessage response)
    {
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Anna Nowak", session.GetProperty("name").GetString());
        Assert.Equal(["alarms.acknowledge", "plant.read"], session.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()));
    }

    private static async Task<string?> DetailAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString();

    private (string, string?)[] AuditSinceUsersAdded() =>
        [.. Users.LastAuditLines(100).Where(l => l.Event != AuditEvent.UserAdded).Select(l => (l.Event.ToString(), l.UserName))];

    private string ReadFile() =>
        string.Concat(Directory.GetFiles(Path.GetDirectoryName(DatabaseFile)!).Select(f =>
        {
            using var stream = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            using var reader = new StreamReader(stream, Encoding.Latin1);
            return reader.ReadToEnd();
        }));

    private sealed class LiveHub : Hub;
}
