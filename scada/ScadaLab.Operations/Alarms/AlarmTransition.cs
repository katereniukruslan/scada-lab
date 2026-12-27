namespace ScadaLab.Operations.Alarms;

/// <summary>What happened to an alarm: one line of the log.</summary>
internal enum AlarmTransition
{
    Raised,

    /// <summary>Its level rose: it asks for attention again.</summary>
    Worsened,

    /// <summary>Its level fell, the cause is still there.</summary>
    Eased,

    /// <summary>The cause is gone.</summary>
    Ended,

    Acknowledged,
}

internal static class AlarmTransitions
{
    /// <summary>What led from one alarm to the next; <c>null</c> when only the delays moved.</summary>
    public static AlarmTransition? Between(Alarm before, Alarm after)
    {
        ArgumentNullException.ThrowIfNull(before);
        ArgumentNullException.ThrowIfNull(after);

        if (after.Number != before.Number) return before.IsActive ? AlarmTransition.Worsened : AlarmTransition.Raised;
        if (before.IsActive && !after.IsActive) return AlarmTransition.Ended;
        if (after.State != before.State) return AlarmTransition.Acknowledged;
        return after.Level < before.Level ? AlarmTransition.Eased : null;
    }
}
