namespace ScadaLab.Acquisition;

/// <summary>
/// A tag value with its quality and timestamps: the published language of the acquisition module (ADR-0002, ADR-0013).
/// </summary>
/// <remarks>
/// Design: invariants checked in the constructor. An instance that breaks ADR-0002 (I1–I4, I6, I7) cannot be created,
/// so every consumer can rely on them without checking. The properties have no setters, so a <c>with</c> expression
/// cannot bypass the checks either.
/// </remarks>
public sealed record TagValue
{
    /// <summary>Creates a tag value.</summary>
    /// <exception cref="ArgumentException">The combination breaks an invariant of ADR-0002.</exception>
    public TagValue(
        string name,
        double? value,
        string unit,
        string source,
        DataQuality quality,
        QualityReason reason,
        DateTimeOffset? sourceTimestamp,
        DateTimeOffset? receivedTimestamp)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentNullException.ThrowIfNull(unit);
        ArgumentException.ThrowIfNullOrWhiteSpace(source);

        // I3: a value is never NaN or infinity.
        if (value is double v && !double.IsFinite(v))
        {
            throw new ArgumentException("A value must be a finite number (ADR-0002, I3).", nameof(value));
        }

        // I1: no value ⇒ Bad.
        if (value is null && quality != DataQuality.Bad)
        {
            throw new ArgumentException("A tag without a value must be Bad (ADR-0002, I1).", nameof(quality));
        }

        // I4: no value ⇔ no timestamps.
        bool hasTimestamps = sourceTimestamp is not null && receivedTimestamp is not null;
        bool hasNoTimestamps = sourceTimestamp is null && receivedTimestamp is null;
        if (value is null ? !hasNoTimestamps : !hasTimestamps)
        {
            throw new ArgumentException("A value comes with both timestamps, no value with none (ADR-0002, I4).", nameof(value));
        }

        // I6: timestamps are UTC.
        if (!IsUtcOrNone(sourceTimestamp) || !IsUtcOrNone(receivedTimestamp))
        {
            throw new ArgumentException("Timestamps must be UTC (ADR-0002, I6).", nameof(sourceTimestamp));
        }

        // I7: Good ⇔ no reason. (I2 follows from I1 and I3.)
        if ((quality == DataQuality.Good) != (reason == QualityReason.None))
        {
            throw new ArgumentException("Good goes with reason None and only with it (ADR-0002, I7).", nameof(reason));
        }

        Name = name;
        Value = value;
        Unit = unit;
        Source = source;
        Quality = quality;
        Reason = reason;
        SourceTimestamp = sourceTimestamp;
        ReceivedTimestamp = receivedTimestamp;
    }

    /// <summary>The tag name, e.g. <c>WTG01.ActivePower</c>.</summary>
    public string Name { get; }

    /// <summary>The value, or <c>null</c> when there is none. Never replaced by 0 (architecture rule 2).</summary>
    public double? Value { get; }

    /// <summary>The engineering unit, e.g. <c>kW</c>.</summary>
    public string Unit { get; }

    /// <summary>
    /// The data source the tag is read from, by its configured name: a device, or a gateway with many devices behind it.
    /// Fixed like the unit. Tags of one source share its link, so when all of them are <c>CommFailure</c> the source is
    /// silent (ADR-0002, D9).
    /// </summary>
    public string Source { get; }

    public DataQuality Quality { get; }

    public QualityReason Reason { get; }

    /// <summary>When the device measured the value; for Modbus, when the response arrived (ADR-0002, D3).</summary>
    public DateTimeOffset? SourceTimestamp { get; }

    /// <summary>When the SCADA server received the value.</summary>
    public DateTimeOffset? ReceivedTimestamp { get; }

    private static bool IsUtcOrNone(DateTimeOffset? timestamp) => timestamp is null || timestamp.Value.Offset == TimeSpan.Zero;

    /// <summary>The state before the first poll (ADR-0002, A1).</summary>
    public static TagValue NoDataYet(string name, string unit, string source) =>
        new(name, null, unit, source, DataQuality.Bad, QualityReason.NoDataYet, null, null);
}
