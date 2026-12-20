using System.Text;

namespace ScadaLab.Simulator.ServicePort;

/// <summary>The service port, section <c>Simulator:ServicePort</c> (ADR-0032).</summary>
internal sealed class ServicePortOptions
{
    public const string SectionName = "Simulator:ServicePort";

    /// <summary>Where the sockets live when <see cref="SocketPath"/> is not set: one file per turbine id.</summary>
    public const string DefaultDirectory = "/tmp/scadalab-sim";

    // sun_path in struct sockaddr_un holds 108 bytes on Linux, the terminating zero included (unix(7)).
    private const int MaxPathBytes = 107;

    /// <summary>The Unix domain socket the service port listens on. Not set: <c>/tmp/scadalab-sim/&lt;turbine id&gt;.sock</c>.</summary>
    public string? SocketPath { get; set; }

    /// <summary>The socket of the turbine with this id.</summary>
    public string SocketPathFor(string turbineId) => SocketPath ?? Path.Combine(DefaultDirectory, turbineId + ".sock");

    /// <summary>An absolute path short enough for a Unix domain socket.</summary>
    public bool IsValidFor(string turbineId)
    {
        var path = SocketPathFor(turbineId);
        return Path.IsPathRooted(path) && Encoding.UTF8.GetByteCount(path) <= MaxPathBytes;
    }
}
