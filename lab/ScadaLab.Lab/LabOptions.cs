namespace ScadaLab.Lab;

/// <summary>Settings of the Lab service, section <c>Lab</c>.</summary>
internal sealed class LabOptions
{
    public const string SectionName = "Lab";

    /// <summary>The port on the loopback interface; the address is not configurable (ADR-0035, safety).</summary>
    public int Port { get; set; } = 5061;

    /// <summary>Where the turbines' service port sockets are, one <c>&lt;id&gt;.sock</c> per turbine (ADR-0032).</summary>
    public string SocketDirectory { get; set; } = "/tmp/scadalab-sim";
}
