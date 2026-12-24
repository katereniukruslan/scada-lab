using System.Net.Sockets;
using System.Text.Json;

namespace ScadaLab.Lab;

/// <summary>Finds the simulated turbines of this machine and talks to their service ports (ADR-0032).</summary>
/// <remarks>
/// Design: anti-corruption layer. The JSON of the service port is known only here; the rest of the service and the
/// browser see <see cref="LabTurbine"/>.
/// </remarks>
internal sealed class TurbineServicePort(LabOptions options)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(2);

    /// <summary>Every turbine with a socket, ordered by id; one that does not answer is listed as not reachable.</summary>
    public async Task<IReadOnlyList<LabTurbine>> ListAsync(CancellationToken cancellationToken) =>
        // All at once: the list takes as long as its slowest turbine.
        await Task.WhenAll(Ids().Select(async id =>
        {
            try
            {
                return await SendAsync(id, HttpMethod.Get, "state", body: null, cancellationToken);
            }
            catch (TurbineUnavailableException)
            {
                return new LabTurbine(id, Reachable: false, Offline: false, WindSpeedMs: null, WindHeldMs: null, PowerPercent: null);
            }
        }));

    /// <summary>Whether a turbine with exactly this id has a socket here. An id from a URL is checked before use.</summary>
    public bool Exists(string id) => Ids().Contains(id, StringComparer.Ordinal);

    public Task<LabTurbine> SetOfflineAsync(string id, bool offline, CancellationToken cancellationToken) =>
        SendAsync(id, offline ? HttpMethod.Post : HttpMethod.Delete, "faults/offline", body: null, cancellationToken);

    /// <summary>Holds the wind at <paramref name="speedMs"/>, or gives it back to the model when null.</summary>
    public Task<LabTurbine> SetWindAsync(string id, double? speedMs, CancellationToken cancellationToken) =>
        SendAsync(id, speedMs is null ? HttpMethod.Delete : HttpMethod.Put, "wind",
            speedMs is { } ms ? JsonContent.Create(new WindBody(ms), options: Json) : null, cancellationToken);

    /// <summary>Changes the power to <paramref name="percent"/> of what the wind gives, or restores it when null.</summary>
    public Task<LabTurbine> SetPowerAsync(string id, double? percent, CancellationToken cancellationToken) =>
        SendAsync(id, percent is null ? HttpMethod.Delete : HttpMethod.Put, "faults/power",
            percent is { } p ? JsonContent.Create(new PowerBody(p), options: Json) : null, cancellationToken);

    private IEnumerable<string> Ids() => Directory.Exists(options.SocketDirectory)
        ? Directory.EnumerateFiles(options.SocketDirectory, "*.sock")
            .Select(path => Path.GetFileNameWithoutExtension(path))
            .Order(StringComparer.Ordinal)
        : [];

    private async Task<LabTurbine> SendAsync(string id, HttpMethod method, string path, HttpContent? body, CancellationToken cancellationToken)
    {
        // The id becomes a file name: only an id found in the folder may get here.
        if (!Exists(id))
        {
            throw new TurbineUnavailableException(id, null);
        }

        // A client per request: a turbine may restart behind the same path, and the Lab sends a few requests a second.
        using var http = Client(Path.Combine(options.SocketDirectory, id + ".sock"));
        using var request = new HttpRequestMessage(method, path) { Content = body };
        try
        {
            using var response = await http.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();
            var json = await response.Content.ReadFromJsonAsync<JsonElement>(Json, cancellationToken);
            // GET /state answers the state, a command {changed, state}.
            var state = (json.TryGetProperty("state", out var inner) ? inner : json).Deserialize<StateBody>(Json)
                ?? throw new JsonException("The service port answered with an empty state.");
            return new LabTurbine(id, Reachable: true, state.Faults.Offline, state.WindSpeedMs, state.WindHeldMs, state.Faults.PowerPercent);
        }
        catch (Exception e) when (e is HttpRequestException or JsonException
            || (e is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            throw new TurbineUnavailableException(id, e);
        }
    }

    private static HttpClient Client(string socketPath) => new(new SocketsHttpHandler
    {
        ConnectCallback = async (_, cancellationToken) =>
        {
            var socket = new Socket(AddressFamily.Unix, SocketType.Stream, ProtocolType.Unspecified);
            try
            {
                await socket.ConnectAsync(new UnixDomainSocketEndPoint(socketPath), cancellationToken);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        },
    })
    { BaseAddress = new Uri("http://sim/"), Timeout = Timeout };

    private sealed record WindBody(double SpeedMs);

    private sealed record PowerBody(double Percent);

    private sealed record StateBody(double? WindSpeedMs, double? WindHeldMs, FaultsBody Faults);

    private sealed record FaultsBody(bool Offline, double? PowerPercent);
}

/// <summary>The turbine's service port did not answer, or answered with an error.</summary>
internal sealed class TurbineUnavailableException(string id, Exception? inner)
    : Exception($"The service port of {id} does not answer.", inner);

/// <summary>What the Lab shows and switches on one turbine. Its power is not here: that is the SCADA's to report.</summary>
/// <param name="Id">The turbine id, e.g. <c>WTG03</c>.</param>
/// <param name="Reachable">Whether its service port answers; <c>false</c> after a killed process.</param>
/// <param name="Offline">Whether its Modbus interface is switched off by the Lab.</param>
/// <param name="WindSpeedMs">The wind the simulator uses now; <c>null</c> when unknown.</param>
/// <param name="WindHeldMs">The wind held by hand; <c>null</c> while the wind model runs.</param>
/// <param name="PowerPercent">What the turbine makes, % of the power its wind gives, 0 to 130; <c>null</c> when just that.</param>
internal sealed record LabTurbine(string Id, bool Reachable, bool Offline, double? WindSpeedMs, double? WindHeldMs, double? PowerPercent);
