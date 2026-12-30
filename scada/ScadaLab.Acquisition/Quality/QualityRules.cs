namespace ScadaLab.Acquisition.Quality;

/// <summary>
/// The data quality rules of ADR-0002: the next value of a tag after one read.
/// </summary>
/// <remarks>
/// Design: a pure function over (previous value, read outcome, device state, time). Time is an argument,
/// so every example of ADR-0002 is a plain unit test without timers. The time of the last successful read
/// is the previous value's received timestamp: on a link failure the value and its timestamps stay (TAG-5),
/// so no extra state is needed.
/// </remarks>
internal static class QualityRules
{
    /// <summary>Computes the next value of a tag.</summary>
    /// <param name="previous">The current value of the tag.</param>
    /// <param name="outcome">How the read ended.</param>
    /// <param name="freshness">What the heartbeat of the device says about its values.</param>
    /// <param name="now">The time of this read, UTC.</param>
    /// <param name="options">Thresholds.</param>
    public static TagValue Next(TagValue previous, ReadOutcome outcome, Freshness freshness, DateTimeOffset now, QualityOptions options)
    {
        ArgumentNullException.ThrowIfNull(previous);
        ArgumentNullException.ThrowIfNull(outcome);
        ArgumentNullException.ThrowIfNull(options);

        return outcome switch
        {
            ReadOutcome.Read read => AfterRead(previous, read, freshness, now),
            ReadOutcome.Rejected => Bad(previous, QualityReason.ConfigError),        // D2, A9: at once
            ReadOutcome.SourceFailed => Bad(previous, QualityReason.SourceError),    // D8, G4: at once
            ReadOutcome.Broken => AfterInternalError(previous),                      // D7: at once
            ReadOutcome.CommFailed =>
                AfterLostLink(previous, QualityReason.CommFailure, now, options),       // D1, A3–A6
            ReadOutcome.DeviceUnreachable =>
                AfterLostLink(previous, QualityReason.DeviceUnreachable, now, options), // D8, G1–G3
            _ => throw new ArgumentOutOfRangeException(nameof(outcome), outcome, "Unknown read outcome."),
        };
    }

    /// <summary>
    /// The next value of a tag whose read or processing ended with an unexpected exception (D7): Bad at once. Nothing
    /// is known about the device, so there is no waiting time as after a lost reply (D1).
    /// </summary>
    public static TagValue AfterInternalError(TagValue previous)
    {
        ArgumentNullException.ThrowIfNull(previous);

        return Bad(previous, QualityReason.InternalError);
    }

    private static TagValue AfterRead(TagValue previous, ReadOutcome.Read read, Freshness freshness, DateTimeOffset now)
    {
        var value = read.Value;

        // D4, C2–C3: NaN or infinity cannot be shown and must not become 0.
        if (!double.IsFinite(value))
        {
            return new TagValue(previous.Name, null, previous.Unit, previous.Source, DataQuality.Bad, QualityReason.InvalidValue, null, null);
        }

        var (quality, reason) = freshness switch
        {
            Freshness.Fresh => (DataQuality.Good, QualityReason.None),
            // B4: the device answers but its logic has stopped — the value is real, its freshness is not.
            Freshness.Stale => (DataQuality.Uncertain, QualityReason.DeviceStale),
            // D10, B9: the value is real, but nobody can tell whether it is fresh. DeviceStale would claim that it is not.
            Freshness.Unverifiable => (DataQuality.Uncertain, QualityReason.ConfigError),
            _ => throw new ArgumentOutOfRangeException(nameof(freshness), freshness, "Unknown freshness."),
        };

        // D3: Modbus carries no measurement time, so both timestamps are the time of the response.
        // OPC UA carries it: the source timestamp is the source's own [UA Part 4 7.11], the received one is ours.
        return new TagValue(previous.Name, value, previous.Unit, previous.Source, quality, reason, read.SourceTimestamp ?? now, now);
    }

    // A link is lost, ours to the source or the source's to its device: one waiting time for both, the reason says which.
    private static TagValue AfterLostLink(TagValue previous, QualityReason reason, DateTimeOffset now, QualityOptions options)
    {
        // Nothing to protect yet (A10): say why there is no data rather than "not polled yet".
        if (previous.ReceivedTimestamp is not DateTimeOffset lastSuccess)
        {
            return Bad(previous, reason);
        }

        // A3–A4: one lost reply is not a lost link; A5: from exactly CommLossAfter on, it is.
        return now - lastSuccess >= options.CommLossAfter
            ? Bad(previous, reason)
            : previous;
    }

    // TAG-5: Bad keeps the last value and its timestamps — never a substituted zero.
    private static TagValue Bad(TagValue previous, QualityReason reason) =>
        new(previous.Name, previous.Value, previous.Unit, previous.Source, DataQuality.Bad, reason, previous.SourceTimestamp, previous.ReceivedTimestamp);
}
