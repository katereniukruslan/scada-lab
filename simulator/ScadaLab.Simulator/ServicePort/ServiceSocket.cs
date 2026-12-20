using System.Net.Sockets;

namespace ScadaLab.Simulator.ServicePort;

/// <summary>Gets the path of the service port's Unix domain socket ready before the web server binds it (ADR-0032).</summary>
internal static class ServiceSocket
{
    /// <summary>
    /// Creates the socket's folder for the owner only and removes a socket file that a killed process left behind.
    /// </summary>
    /// <remarks>
    /// A socket file outlives a process stopped with SIGKILL, and binding fails while the file exists. Whether the file
    /// is a leftover or belongs to a live simulator is told by connecting to it: a live one answers, a leftover refuses.
    /// A live one means two turbines with the same id on one machine, which is a configuration error.
    /// </remarks>
    /// <exception cref="InvalidOperationException">A running process already listens on <paramref name="path"/>.</exception>
    public static void Prepare(string path)
    {
        var folder = Path.GetDirectoryName(path) ?? throw new ArgumentException("The socket path has no folder.", nameof(path));
        if (OperatingSystem.IsWindows())
        {
            Directory.CreateDirectory(folder);
        }
        else
        {
            // rwx for the owner only: nobody else may reach the turbine's service port (a no-op for an existing folder).
            Directory.CreateDirectory(folder, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }

        if (!File.Exists(path))
        {
            return;
        }

        using var probe = new Socket(AddressFamily.Unix, SocketType.Stream, ProtocolType.Unspecified);
        try
        {
            probe.Connect(new UnixDomainSocketEndPoint(path));
        }
        catch (SocketException)
        {
            File.Delete(path);   // nobody listens: a leftover of a killed process
            return;
        }

        throw new InvalidOperationException(
            $"{path} belongs to a running simulator: two turbines with the same id? Set Simulator:Turbine:Id or Simulator:ServicePort:SocketPath.");
    }
}
