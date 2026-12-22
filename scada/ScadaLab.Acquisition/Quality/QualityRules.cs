namespace ScadaLab.Acquisition.Quality;

/// <summary>
/// The data quality rules of ADR-0002: the next value of a tag after one read.
/// </summary>
/// <remarks>
/// Design: a pure function over (previous value, read outcome, device state, time). Time is an argument,
/// so every example of ADR-0002 is a plain unit test without timers. The time of the last successful read
/// is the previous value's received timestamp: on a link failure the value and its timestamps stay (I5),
/// so no extra state is needed.
/// </remarks>
internal static class QualityRules
{
    /// <summary>Computes the next value of a tag.</summary>
    /// <param name="previous">The current value of the tag.</param>
    /// <param name="outcome">How the read ended.</param>
    /// <param name="deviceStale">Whether the device heartbeat has stopped (<see cref="HeartbeatState.IsStale"/>).</param>
    /// <param name="now">The time of this read, UTC.</param>
    /// <param name="options">Thresholds.</param>
    public static TagValue Next(TagValue previous, ReadOutcome outcome, bool deviceStale, DateTimeOffset now, QualityOptions options)
    {
        ArgumentNullException.ThrowIfNull(previous);
        ArgumentNullException.ThrowIfNull(outcome);
        ArgumentNullException.ThrowIfNull(options);

        return outcome switch
        {
            ReadOutcome.Read read => AfterRead(previous, read, deviceStale, now),
            ReadOutcome.Rejected => Bad(previous, QualityReason.ConfigError),        // D2, A9: at once
            ReadOutcome.CommFailed => AfterCommFailure(previous, now, options),       // D1, A3–A6
            _ => throw new ArgumentOutOfRangeException(nameof(outcome), outcome, "Unknown read outcome."),
        };
    }

    private static TagValue AfterRead(TagValue previous, ReadOutcome.Read read, bool deviceStale, DateTimeOffset now)
    {
        var value = read.Value;

        // D4, C2–C3: NaN or infinity cannot be shown and must not become 0.
        if (!double.IsFinite(value))
        {
            return new TagValue(previous.Name, null, previous.Unit, DataQuality.Bad, QualityReason.InvalidValue, null, null);
        }

        // B4: the device answers but its logic has stopped — the value is real, its freshness is not.
        var (quality, reason) = deviceStale
            ? (DataQuality.Uncertain, QualityReason.DeviceStale)
            : (DataQuality.Good, QualityReason.None);

        // D3: Modbus carries no measurement time, so both timestamps are the time of the response.
        // OPC UA carries it: the source timestamp is the source's own [UA Part 4 7.11], the received one is ours.
        return new TagValue(previous.Name, value, previous.Unit, quality, reason, read.SourceTimestamp ?? now, now);
    }

    private static TagValue AfterCommFailure(TagValue previous, DateTimeOffset now, QualityOptions options)
    {
        // Nothing to protect yet (A10): say why there is no data rather than "not polled yet".
        if (previous.ReceivedTimestamp is not DateTimeOffset lastSuccess)
        {
            return Bad(previous, QualityReason.CommFailure);
        }

        // A3–A4: one lost reply is not a lost link; A5: from exactly CommLossAfter on, it is.
        return now - lastSuccess >= options.CommLossAfter
            ? Bad(previous, QualityReason.CommFailure)
            : previous;
    }

    // I5: Bad keeps the last value and its timestamps — never a substituted zero.
    private static TagValue Bad(TagValue previous, QualityReason reason) =>
        new(previous.Name, previous.Value, previous.Unit, DataQuality.Bad, reason, previous.SourceTimestamp, previous.ReceivedTimestamp);
}
