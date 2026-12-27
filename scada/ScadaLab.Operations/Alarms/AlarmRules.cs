using System.Collections.Immutable;

namespace ScadaLab.Operations.Alarms;

/// <summary>The life of an alarm (ADR-0043).</summary>
/// <remarks>
/// Design: functional core, like a reducer: the previous alarm, what is seen now and the time in, the next alarm out. A
/// transition to log is a new state, level or number; the delays alone are not one (and arrays compare by reference, so two
/// alarms are not compared as a whole).
/// </remarks>
internal static class AlarmRules
{
    /// <summary>The alarm after one more look at its cause.</summary>
    /// <param name="definition">Its levels and delays.</param>
    /// <param name="alarm">The alarm so far.</param>
    /// <param name="level">The level the cause has now, 0 for none; <c>null</c>: missing data, nobody knows.</param>
    /// <param name="now">The time of this look, UTC.</param>
    public static Alarm Next(AlarmDefinition definition, Alarm alarm, int? level, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(definition);
        ArgumentNullException.ThrowIfNull(alarm);

        // The cause at level 2 is also at level 1: every switch asks "at least mine?".
        ImmutableArray<DelayedSwitch> switches =
        [
            .. definition.Levels.Select((l, index) => alarm.Switches[index].Next(level is null ? null : level > index, now, l.OnDelay, l.OffDelay)),
        ];
        var raised = 0;
        for (var index = 0; index < switches.Length; index++)
        {
            if (switches[index].IsOn) raised = index + 1;
        }

        return After(alarm with { Switches = switches }, raised, now);
    }

    /// <summary>The operator has seen the alarm.</summary>
    /// <param name="alarm">The alarm so far.</param>
    /// <param name="number">The <see cref="Alarm.Number"/> the operator saw.</param>
    /// <returns>
    /// The next alarm, or <c>null</c> when the number is another one: the operator has not seen what is there now
    /// [UA Part 9 5.7.3]. A second acknowledgement of the same number, from another workstation, changes nothing.
    /// </returns>
    public static Alarm? Acknowledge(Alarm alarm, long number)
    {
        ArgumentNullException.ThrowIfNull(alarm);
        if (number != alarm.Number) return null;

        return alarm.State switch
        {
            AlarmState.Unacknowledged => alarm with { State = AlarmState.Acknowledged },
            AlarmState.ReturnedUnacknowledged => Closed(alarm),
            _ => alarm,
        };
    }

    private static Alarm After(Alarm alarm, int raised, DateTimeOffset now)
    {
        var active = alarm.State is AlarmState.Unacknowledged or AlarmState.Acknowledged;

        return (active, raised) switch
        {
            (false, 0) => alarm,
            (false, _) => alarm with { State = AlarmState.Unacknowledged, Level = raised, Number = alarm.Number + 1, RaisedAt = now, EndedAt = null },
            (true, 0) => alarm.State == AlarmState.Acknowledged
                ? Closed(alarm with { EndedAt = now })
                : alarm with { State = AlarmState.ReturnedUnacknowledged, EndedAt = now },
            // Worse than what was acknowledged: it asks again. RaisedAt stays, it is the same trouble.
            (true, _) when raised > alarm.Level => alarm with { State = AlarmState.Unacknowledged, Level = raised, Number = alarm.Number + 1 },
            _ => alarm with { Level = raised },
        };
    }

    // Seen and over. The number stays: the next one must differ from it.
    private static Alarm Closed(Alarm alarm) => alarm with { State = AlarmState.Normal, Level = 0 };
}
