namespace ScadaLab.Acquisition;

/// <summary>
/// The current tag values the acquisition module publishes: a snapshot to start from and a stream of changes after it
/// (ADR-0006). Every consumer — the REST endpoint, the SignalR hub, later History and the Lab recorder — reads them here.
/// </summary>
/// <remarks>
/// Design: ports and adapters on the delivery side. The module does not know how its values travel; HTTP and
/// WebSocket are adapters on this port, like the Modbus adapter is on <c>IDeviceReader</c> (ADR-0013).
/// Report by exception: a change is a new value, quality or reason, not a new read of the same value (ADR-0006).
/// </remarks>
public interface ITagValues
{
    /// <summary>All current values, ordered by tag name, and the sequence number they belong to.</summary>
    TagSnapshot Snapshot();

    /// <summary>
    /// Every change from the moment the enumeration starts, in sequence order, until <paramref name="cancellationToken"/>
    /// is cancelled. Each subscriber has its own queue: a slow subscriber delays only itself, never polling.
    /// </summary>
    /// <param name="window">
    /// How long to collect after the first change before a batch is given out; not negative. Zero: what is queued by then.
    /// </param>
    /// <param name="cancellationToken">Ends the enumeration with <see cref="OperationCanceledException"/>.</param>
    /// <returns>Batches that are never empty. No change is left out: every sequence number appears once.</returns>
    IAsyncEnumerable<IReadOnlyList<TagChange>> Changes(TimeSpan window, CancellationToken cancellationToken);
}

/// <summary>The values of all tags at one point of the change sequence (ADR-0006).</summary>
/// <param name="Sequence">
/// The number of the last change in the snapshot: grows by one with every change, starts again when the server restarts.
/// Not a contract version: those are <c>TelemetryApi.Version</c> and <c>TelemetryHub.Version</c> (ADR-0018).
/// </param>
/// <param name="Tags">All tags, ordered by name.</param>
public sealed record TagSnapshot(long Sequence, IReadOnlyList<TagValue> Tags);

/// <summary>One change of one tag, with its number in the change sequence.</summary>
/// <param name="Sequence">Its number: see <see cref="TagSnapshot"/>. The order of changes, also when the clock is set back.</param>
/// <param name="ChangedAt">
/// When the server stored the change, UTC. The timestamps of <paramref name="Value"/> cannot say it: a tag that goes
/// <see cref="DataQuality.Bad"/> on a lost link keeps those of its last value (ADR-0002, I5; ADR-0042).
/// </param>
/// <param name="Value">The tag after the change.</param>
public sealed record TagChange(long Sequence, DateTimeOffset ChangedAt, TagValue Value);
