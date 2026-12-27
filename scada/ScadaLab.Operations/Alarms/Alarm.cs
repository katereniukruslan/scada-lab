using System.Collections.Immutable;

namespace ScadaLab.Operations.Alarms;

/// <summary>Where an alarm is in its life (ADR-0043). Active and acknowledged are independent [UA Part 9 4.8].</summary>
internal enum AlarmState
{
    /// <summary>Nothing to say: not in the list.</summary>
    Normal,

    /// <summary>The cause is there and nobody has seen it.</summary>
    Unacknowledged,

    /// <summary>The cause is there, the operator knows.</summary>
    Acknowledged,

    /// <summary>The cause is gone and nobody has seen it: it stays in the list.</summary>
    ReturnedUnacknowledged,
}

/// <summary>One alarm with all that the rules must remember between two looks.</summary>
/// <param name="State">Where it is in its life.</param>
/// <param name="Level">The raised level, from 1; 0 only in <see cref="AlarmState.Normal"/>. After the end, the last one.</param>
/// <param name="Number">
/// What an acknowledgement names. Grows each time the alarm asks for attention: when it is raised and when its level rises.
/// </param>
/// <param name="RaisedAt">When it was raised, UTC.</param>
/// <param name="EndedAt">When it ended, UTC; <c>null</c> while it is active.</param>
/// <param name="Switches">The delays, one for each level.</param>
internal sealed record Alarm(
    AlarmState State, int Level, long Number, DateTimeOffset? RaisedAt, DateTimeOffset? EndedAt, ImmutableArray<DelayedSwitch> Switches)
{
    /// <summary>Whether the cause is there.</summary>
    public bool IsActive => IsActiveIn(State);

    /// <summary>An alarm that has never been raised.</summary>
    public static Alarm Never(AlarmDefinition definition)
    {
        ArgumentNullException.ThrowIfNull(definition);

        return new(AlarmState.Normal, 0, 0, null, null, SwitchesAt(definition, 0));
    }

    /// <summary>
    /// The alarm after a restart, from what was stored. The delays are not stored: a wait that had begun begins again.
    /// </summary>
    public static Alarm Restore(
        AlarmDefinition definition, AlarmState state, int level, long number, DateTimeOffset? raisedAt, DateTimeOffset? endedAt)
    {
        ArgumentNullException.ThrowIfNull(definition);

        // The settings may have fewer levels than when it was stored.
        var known = Math.Min(level, definition.Levels.Count);
        return new(state, known, number, raisedAt, endedAt, SwitchesAt(definition, IsActiveIn(state) ? known : 0));
    }

    private static bool IsActiveIn(AlarmState state) => state is AlarmState.Unacknowledged or AlarmState.Acknowledged;

    private static ImmutableArray<DelayedSwitch> SwitchesAt(AlarmDefinition definition, int level) =>
        [.. definition.Levels.Select((_, index) => new DelayedSwitch(index < level))];
}
