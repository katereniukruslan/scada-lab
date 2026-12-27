using ScadaLab.Acquisition;

namespace ScadaLab.Operations.Alarms;

/// <summary>What the tags say about the cause of each alarm: a level, 0 for none, <c>null</c> when they cannot say.</summary>
/// <remarks>Design: functional core. The only place that reads qualities and reasons for alarms.</remarks>
internal static class AlarmCauses
{
    /// <summary>Too much power: the level is the value of the <c>OverPower</c> tag (ADR-0040).</summary>
    public static int? OverPower(TagValue overPower)
    {
        ArgumentNullException.ThrowIfNull(overPower);

        // The last value of a lost link or of a frozen controller says nothing about now. With a heartbeat that cannot be
        // read (ADR-0002, D10) the value is real: silence would hide a real danger.
        return overPower.Quality == DataQuality.Bad || overPower.Reason == QualityReason.DeviceStale ? null : (int?)overPower.Value;
    }

    /// <summary>No data from one turbine.</summary>
    /// <param name="tag">A tag measured by the turbine.</param>
    /// <param name="sharedSource">Whether its source has other turbines behind it too.</param>
    public static int? NoData(TagValue tag, bool sharedSource)
    {
        ArgumentNullException.ThrowIfNull(tag);

        return tag.Reason switch
        {
            QualityReason.DeviceUnreachable or QualityReason.DeviceStale => 1,
            // The shared source is silent: that is its own alarm, and what is behind it nobody knows (ADR-0043).
            QualityReason.CommFailure => sharedSource ? null : 1,
            // The turbine answers; that the answer is of no use is another trouble.
            QualityReason.None or QualityReason.ConfigError or QualityReason.InvalidValue => 0,
            _ => null,
        };
    }

    /// <summary>No link to a source with several turbines.</summary>
    /// <param name="tags">All tags of the source.</param>
    public static int? SourceSilent(IReadOnlyCollection<TagValue> tags)
    {
        ArgumentNullException.ThrowIfNull(tags);

        // CommFailure is about the source itself (QualityReason), so one tag is enough.
        if (tags.Any(t => t.Reason == QualityReason.CommFailure)) return 1;

        // Any other answer came through the link, except these two: nothing polled yet, or our own bug.
        return tags.Any(t => t.Reason is not (QualityReason.NoDataYet or QualityReason.InternalError)) ? 0 : null;
    }
}
