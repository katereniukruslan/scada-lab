using System.Net.Sockets;
using ScadaLab.Simulator.ServicePort;

namespace ScadaLab.Simulator.Tests;

public class ServicePortTests
{
    [Fact]
    public void Socket_is_named_after_the_turbine_unless_set()
    {
        Assert.Equal("/tmp/scadalab-sim/WTG03.sock", new ServicePortOptions().SocketPathFor("WTG03"));
        Assert.Equal("/run/x.sock", new ServicePortOptions { SocketPath = "/run/x.sock" }.SocketPathFor("WTG03"));
    }

    [Theory]
    [InlineData("relative.sock")]   // must be absolute
    [InlineData("/tmp/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.sock")] // 112 bytes
    public void Socket_path_must_be_absolute_and_fit_sun_path(string path)
    {
        Assert.False(new ServicePortOptions { SocketPath = path }.IsValidFor("WTG01"));
    }

    [Fact]
    public void Prepare_removes_a_socket_nobody_listens_on()
    {
        // A killed process leaves its socket file behind. .NET unlinks the file when a socket is disposed, so the
        // file is moved away from the name the socket knows first: after Dispose it stays, and nobody listens on it.
        var path = NewPath();
        using (var dead = Listen(path + ".orig"))
        {
            File.Move(path + ".orig", path);
        }
        Assert.True(File.Exists(path));

        ServiceSocket.Prepare(path);

        Assert.False(File.Exists(path));
    }

    [Fact]
    public void Prepare_refuses_a_socket_a_live_process_listens_on()
    {
        var path = NewPath();
        using var live = Listen(path);

        Assert.Throws<InvalidOperationException>(() => ServiceSocket.Prepare(path));
        Assert.True(File.Exists(path));
    }

    [Fact]
    public void Prepare_creates_the_folder_for_the_owner_only()
    {
        var path = NewPath();

        ServiceSocket.Prepare(path);

        var folder = Path.GetDirectoryName(path)!;
        Assert.True(Directory.Exists(folder));
        if (!OperatingSystem.IsWindows())
        {
            Assert.Equal(UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute, File.GetUnixFileMode(folder));
        }
    }

    private static string NewPath() => Path.Combine(Path.GetTempPath(), "sim-test-" + Guid.NewGuid().ToString("N")[..8], "t.sock");

    private static Socket Listen(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var socket = new Socket(AddressFamily.Unix, SocketType.Stream, ProtocolType.Unspecified);
        socket.Bind(new UnixDomainSocketEndPoint(path));
        socket.Listen();
        return socket;
    }
}
