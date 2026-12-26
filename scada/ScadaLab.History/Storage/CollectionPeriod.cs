namespace ScadaLab.History.Storage;

/// <summary>
/// A time during which the history was collected without a break. What lies between two periods is unknown: a gap, not
/// the last value (ADR-0042).
/// </summary>
internal sealed class CollectionPeriod
{
    public long Id { get; init; }

    public required DateTimeOffset StartedAt { get; init; }

    /// <summary>The last moment known to be covered. It moves with every write, so a crash needs no closing record.</summary>
    public required DateTimeOffset LastSeenAt { get; init; }
}
