using System.Net.Sockets;
using System.Text.Json;
using ScadaLab.Simulator.ServicePort;

namespace ScadaLab.Simulator.Ctl;

/// <summary>An HTTP client for one turbine's service port, over its Unix domain socket (ADR-0032).</summary>
/// <remarks>
/// Design: the transport stays behind one constructor. HttpClient opens a connection per request through
/// <see cref="SocketsHttpHandler.ConnectCallback"/>, which connects to the socket file instead of a TCP address;
/// everything above it is ordinary HTTP and JSON.
/// </remarks>
internal sealed class ServicePortClient : IDisposable
{
    // The same JSON conventions as minimal APIs use by default: camelCase names, case-insensitive reading.
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly HttpClient _http;

    public ServicePortClient(string socketPath)
    {
        SocketPath = socketPath;
        var handler = new SocketsHttpHandler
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
        };
        // The host name is required by HTTP and ignored here: the socket decides where the request goes.
        _http = new HttpClient(handler) { BaseAddress = new Uri("http://sim/"), Timeout = TimeSpan.FromSeconds(3) };
    }

    public string SocketPath { get; }

    public Task<StateDto> StateAsync(CancellationToken cancellationToken = default) =>
        ReadAsync<StateDto>(_http.GetAsync("state", cancellationToken), cancellationToken);

    public Task<ChangeDto> SwitchAsync(string fault, bool on, CancellationToken cancellationToken = default) =>
        ReadAsync<ChangeDto>(
            on ? _http.PostAsync($"faults/{fault}", content: null, cancellationToken) : _http.DeleteAsync($"faults/{fault}", cancellationToken),
            cancellationToken);

    /// <summary>Holds the wind at <paramref name="ms"/>, or gives it back to the model when null.</summary>
    public Task<ChangeDto> WindAsync(double? ms, CancellationToken cancellationToken = default) =>
        ReadAsync<ChangeDto>(
            ms is { } speed
                ? _http.PutAsJsonAsync("wind", new WindDto(speed), Json, cancellationToken)
                : _http.DeleteAsync("wind", cancellationToken),
            cancellationToken);

    /// <summary>Changes the power to <paramref name="percent"/> of what the wind gives, or restores it when null.</summary>
    public Task<ChangeDto> PowerAsync(double? percent, CancellationToken cancellationToken = default) =>
        ReadAsync<ChangeDto>(
            percent is { } p
                ? _http.PutAsJsonAsync("faults/power", new PowerDto(p), Json, cancellationToken)
                : _http.DeleteAsync("faults/power", cancellationToken),
            cancellationToken);

    public void Dispose() => _http.Dispose();

    private static async Task<T> ReadAsync<T>(Task<HttpResponseMessage> request, CancellationToken cancellationToken)
    {
        using var response = await request;
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<T>(Json, cancellationToken)
            ?? throw new InvalidOperationException("The service port answered with an empty body.");
    }
}
