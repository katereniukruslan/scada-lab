namespace ScadaLab.Operations.Alarms.Storage;

/// <summary>One line of the log: what happened, and the whole alarm after it. The last line of an alarm is its present state.</summary>
internal sealed class StoredTransition
{
    /// <summary>Set by the database, rising: the order of the lines.</summary>
    public long Id { get; init; }

    /// <summary><see cref="AlarmDefinition.Id"/>.</summary>
    public required string Alarm { get; init; }

    /// <summary><see cref="AlarmDefinition.Subject"/>.</summary>
    public required string Subject { get; init; }

    public required DateTimeOffset At { get; init; }

    public required AlarmTransition Transition { get; init; }

    public required AlarmState State { get; init; }

    public required int Level { get; init; }

    /// <summary>What was wrong. Of the level before, for a line that closes the alarm.</summary>
    public required AlarmCondition Condition { get; init; }

    /// <summary>The priority when it happened: the settings may change later. Of the same level as the condition.</summary>
    public required AlarmPriority Priority { get; init; }

    public required long Number { get; init; }

    public DateTimeOffset? RaisedAt { get; init; }

    public DateTimeOffset? EndedAt { get; init; }

    /// <summary>
    /// Who did it; <c>null</c> when it was no person, or from before there were users. A copy, no link to the file of users: the
    /// line says who it was then (ADR-0044).
    /// </summary>
    public long? UserId { get; init; }

    /// <summary>The name of <see cref="UserId"/> as it was then.</summary>
    public string? UserName { get; init; }
}
