using ScadaLab.Acquisition;

namespace ScadaLab.History.Storage;

/// <summary>
/// One change of one tag. It holds until the next change of the tag, but not beyond the end of its collection period
/// (ADR-0042).
/// </summary>
internal sealed class StoredChange
{
    /// <summary>Set by the database, rising: tells the order of two changes within one millisecond.</summary>
    public long Id { get; init; }

    public long PeriodId { get; init; }

    /// <summary>The tag name, e.g. <c>WTG01.ActivePower</c>.</summary>
    public required string Tag { get; init; }

    /// <summary>When the change happened: the time axis of the history.</summary>
    public required DateTimeOffset ChangedAt { get; init; }

    /// <summary>The value, or <c>null</c> when there was none. Never replaced by 0 (architecture rule 2).</summary>
    public double? Value { get; init; }

    public required DataQuality Quality { get; init; }

    public required QualityReason Reason { get; init; }

    /// <summary>When the device measured the value; older than <see cref="ChangedAt"/> after a lost link (ADR-0002, I5).</summary>
    public DateTimeOffset? SourceTimestamp { get; init; }
}
