namespace ScadaLab.Operations.Alarms;

/// <summary>How important an alarm is; in rising order.</summary>
public enum AlarmPriority
{
    Low,
    Medium,
    High,
}

/// <summary>What is wrong.</summary>
public enum AlarmCondition
{
    /// <summary>A turbine gives more than its rated power.</summary>
    AboveRated,

    /// <summary>A turbine gives more than the maximum of its type.</summary>
    AboveMaximum,

    /// <summary>A turbine sends no data, or its controller is frozen.</summary>
    NoData,

    /// <summary>There is no link to a data source with several turbines.</summary>
    SourceSilent,
}

/// <summary>One level of an alarm.</summary>
/// <param name="Condition">What is wrong at this level.</param>
/// <param name="Priority">Its importance.</param>
/// <param name="OnDelay">How long the cause must last to raise it.</param>
/// <param name="OffDelay">How long the cause must be gone to end it.</param>
internal sealed record AlarmLevel(AlarmCondition Condition, AlarmPriority Priority, TimeSpan OnDelay, TimeSpan OffDelay);

/// <summary>What can be raised: "too much power at WTG05", with its levels from the lowest to the highest.</summary>
/// <remarks>
/// Two levels of one cause are one alarm: above the maximum is also above rated, and two lines would say one thing twice
/// (ADR-0043).
/// </remarks>
internal sealed record AlarmDefinition
{
    /// <exception cref="ArgumentException">There is no name, no subject or no level.</exception>
    public AlarmDefinition(string id, string subject, params IReadOnlyList<AlarmLevel> levels)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(id);
        ArgumentException.ThrowIfNullOrWhiteSpace(subject);
        ArgumentNullException.ThrowIfNull(levels);
        if (levels.Count == 0) throw new ArgumentException("An alarm needs at least one level.", nameof(levels));

        Id = id;
        Subject = subject;
        Levels = levels;
    }

    /// <summary>Unique and stable: the log finds the alarm by it after a restart.</summary>
    public string Id { get; }

    /// <summary>What it is about: a turbine or a data source.</summary>
    public string Subject { get; }

    public IReadOnlyList<AlarmLevel> Levels { get; }
}
