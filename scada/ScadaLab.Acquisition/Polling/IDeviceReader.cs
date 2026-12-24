using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// The port between polling and a protocol: one device that can be read, described without any protocol terms.
/// Modbus (<c>Modbus/ModbusDeviceReader</c>) and OPC UA (<c>OpcUa/OpcUaServerReader</c>) implement it, IEC 104 in stage 3.
/// </summary>
/// <remarks>
/// Design: ports and adapters with dependency inversion. The interface belongs to its consumer (polling), the
/// adapters depend on it, and polling never depends on an adapter. Only the module's composition root
/// (<c>AddAcquisition</c>) knows both sides.
/// </remarks>
internal interface IDeviceReader : IDisposable
{
    /// <summary>The configured name, unique among all readers: the <c>source</c> of its tags (ADR-0002, D9).</summary>
    string Name { get; }

    /// <summary>Where the device is, in the adapter's own words, for logs (e.g. <c>localhost:5020, unit 1</c>).</summary>
    string Endpoint { get; }

    TimeSpan PollPeriod { get; }

    IReadOnlyList<TagDefinition> Tags { get; }

    /// <summary>Reads the device heartbeat, if the device has one.</summary>
    Task<HeartbeatReading> ReadHeartbeatAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Reads all <see cref="Tags"/> in as few requests as the protocol allows (ADR-0038) and returns an outcome for each,
    /// by tag name. A problem with one tag is that tag's outcome and leaves the others alone; an exception means that
    /// nothing is known about any of them.
    /// </summary>
    Task<IReadOnlyDictionary<string, ReadOutcome>> ReadTagsAsync(CancellationToken cancellationToken);
}

/// <summary>A tag as polling sees it: a name and a unit, nothing about where it lives in a protocol.</summary>
internal sealed record TagDefinition(string Name, string Unit);

/// <summary>How a heartbeat read ended.</summary>
internal abstract record HeartbeatReading
{
    private HeartbeatReading() { }

    /// <summary>The device has no heartbeat configured.</summary>
    public sealed record NotConfigured : HeartbeatReading;

    public sealed record Value(ushort Counter) : HeartbeatReading;

    /// <summary>
    /// The link answered and the source says it serves live data, but it has no counter to compare
    /// (e.g. an OPC UA server in state Running).
    /// </summary>
    public sealed record Alive : HeartbeatReading;

    /// <summary>No answer, or the source says it does not serve data now: the link is down for this poll.</summary>
    public sealed record NoAnswer : HeartbeatReading;

    /// <summary>The device rejected the request, e.g. a wrong heartbeat address.</summary>
    public sealed record Rejected : HeartbeatReading;
}
