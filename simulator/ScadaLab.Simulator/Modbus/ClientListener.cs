using System.Net;
using System.Net.Sockets;
using FluentModbus;

namespace ScadaLab.Simulator.Modbus;

/// <summary>Accepts the clients of the Modbus server and closes the connections nobody is behind any more.</summary>
/// <remarks>
/// The library can do this itself, but it can lock up for good while it does. FluentModbus 5.3.2 drops a client after a
/// minute of silence: it takes its Lock and, inside it, waits for the client's handler (ModbusTcpServer.cs,
/// ModbusRequestHandler.Dispose). A request that arrives in that moment makes the handler wait for the same Lock, and the
/// turbine model stops with them. After the sleep of a laptop it is the rule, not the exception. So the library's timeout
/// is off (<see cref="ModbusDevice"/>), and this class closes connections without the library's Lock.
/// </remarks>
internal sealed class ClientListener : ITcpClientProvider
{
    private static readonly TimeSpan CheckPeriod = TimeSpan.FromSeconds(1);

    private readonly TcpListener _listener;
    private readonly Timer _timer;
    private readonly Lock _lock = new();
    // Client → in how many checks in a row it looked gone.
    private readonly Dictionary<TcpClient, int> _clients = [];
    private bool _disposed;

    /// <exception cref="SocketException">The port is taken.</exception>
    public ClientListener(IPEndPoint endpoint)
    {
        _listener = new TcpListener(endpoint);
        _listener.Start();
        _timer = new Timer(_ => CloseGone(), null, CheckPeriod, CheckPeriod);
    }

    /// <summary>Where it listens; with port 0 the system chose the port.</summary>
    public IPEndPoint Endpoint => (IPEndPoint)_listener.LocalEndpoint;

    public async Task<TcpClient> AcceptTcpClientAsync()
    {
        while (true)
        {
            var client = await _listener.AcceptTcpClientAsync();
            try
            {
                // A client that vanished without a goodbye (a pulled cable) is found by TCP itself.
                client.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.KeepAlive, true);
                client.Client.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveTime, 60);
                client.Client.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveInterval, 10);
                client.Client.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveRetryCount, 3);
            }
            catch (SocketException)
            {
                client.Dispose(); // gone already: an exception here would end the library's accept loop
                continue;
            }

            lock (_lock)
            {
                if (_disposed)
                {
                    client.Dispose();
                    throw new ObjectDisposedException(nameof(ClientListener));
                }

                _clients.Add(client, 0);
            }

            return client;
        }
    }

    /// <summary>Closes the port and every connection.</summary>
    public void Dispose()
    {
        _timer.Dispose();
        _listener.Stop();
        lock (_lock)
        {
            _disposed = true;
            foreach (var client in _clients.Keys)
            {
                client.Dispose();
            }

            _clients.Clear();
        }
    }

    // Closing the socket ends the library's handler, and its own clean-up then removes a handler that has finished.
    private void CloseGone()
    {
        lock (_lock)
        {
            foreach (var (client, seen) in _clients.ToList())
            {
                // Twice in a row: a request read between the two questions of IsGone looks the same once.
                if (!IsGone(client))
                {
                    _clients[client] = 0;
                }
                else if (seen == 0)
                {
                    _clients[client] = 1;
                }
                else
                {
                    client.Dispose();
                    _clients.Remove(client);
                }
            }
        }
    }

    // Readable with nothing to read: the other side closed the connection.
    private static bool IsGone(TcpClient client)
    {
        try
        {
            return client.Client is not { } socket || (socket.Poll(TimeSpan.Zero, SelectMode.SelectRead) && socket.Available == 0);
        }
        catch (Exception e) when (e is SocketException or ObjectDisposedException)
        {
            return true;
        }
    }
}
