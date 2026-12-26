using System.Net;
using System.Net.Sockets;
using ScadaLab.Simulator.Modbus;

namespace ScadaLab.IntegrationTests;

/// <summary>The simulator closes dead connections itself: the library locks up when it does (ClientListener).</summary>
public sealed class ClientListenerTests
{
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(10);

    [Fact]
    public async Task Closes_a_client_that_left_and_keeps_a_silent_one()
    {
        using var listener = new ClientListener(new IPEndPoint(IPAddress.Loopback, 0));
        using var left = new TcpClient();
        using var silent = new TcpClient();
        await left.ConnectAsync(listener.Endpoint);
        using var acceptedLeft = await listener.AcceptTcpClientAsync().WaitAsync(Wait);
        await silent.ConnectAsync(listener.Endpoint);
        using var acceptedSilent = await listener.AcceptTcpClientAsync().WaitAsync(Wait);

        var stream = left.GetStream();
        // Half closed: this side still sees when the other one closes too.
        left.Client.Shutdown(SocketShutdown.Send);

        Assert.Equal(0, await stream.ReadAsync(new byte[1]).AsTask().WaitAsync(Wait));
        await acceptedSilent.GetStream().WriteAsync(new byte[] { 7 });
        Assert.Equal(7, silent.GetStream().ReadByte());
    }

    [Fact]
    public async Task Closes_every_connection_with_the_port()
    {
        var listener = new ClientListener(new IPEndPoint(IPAddress.Loopback, 0));
        using var client = new TcpClient();
        await client.ConnectAsync(listener.Endpoint);
        using var accepted = await listener.AcceptTcpClientAsync().WaitAsync(Wait);

        listener.Dispose();

        Assert.Equal(0, await client.GetStream().ReadAsync(new byte[1]).AsTask().WaitAsync(Wait));
    }
}
