namespace ScadaLab.Operations.Alarms;

/// <summary>How important an alarm is; in rising order.</summary>
internal enum AlarmPriority
{
    Low,
    Medium,
    High,
}

/// <summary>One level of an alarm.</summary>
/// <param name="Priority">Its importance.</param>
/// <param name="OnDelay">How long the cause must last to raise it.</param>
/// <param name="OffDelay">How long the cause must be gone to end it.</param>
internal sealed record AlarmLevel(AlarmPriority Priority, TimeSpan OnDelay, TimeSpan OffDelay);

/// <summary>What can be raised: "too much power at WTG05", with its levels from the lowest to the highest.</summary>
/// <remarks>
/// Two levels of one cause are one alarm: above the maximum is also above rated, and two lines would say one thing twice
/// (ADR-0043).
/// </remarks>
internal sealed record AlarmDefinition
{
    /// <exception cref="ArgumentException">There is no name or no level.</exception>
    public AlarmDefinition(string id, params IReadOnlyList<AlarmLevel> levels)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(id);
        ArgumentNullException.ThrowIfNull(levels);
        if (levels.Count == 0) throw new ArgumentException("An alarm needs at least one level.", nameof(levels));

        Id = id;
        Levels = levels;
    }

    /// <summary>Unique and stable: the log finds the alarm by it after a restart.</summary>
    public string Id { get; }

    public IReadOnlyList<AlarmLevel> Levels { get; }
}
