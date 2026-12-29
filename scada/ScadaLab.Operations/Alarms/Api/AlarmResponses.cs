namespace ScadaLab.Operations.Alarms.Api;

/// <summary>All alarms that ask for something, as <c>GET /api/v1/alarms</c> and the hub send them.</summary>
/// <param name="Sequence">
/// Grows with every change of the list. Of two lists of one connection the greater one is newer; after a restart of the server it
/// starts again (ADR-0043).
/// </param>
/// <param name="Alarms">Active, or over and not acknowledged. The newest first.</param>
public sealed record AlarmListResponse(long Sequence, IReadOnlyList<AlarmResponse> Alarms)
{
    internal static AlarmListResponse From(AlarmSnapshot snapshot) =>
        new(snapshot.Sequence, [.. snapshot.Alarms.Select(a => AlarmResponse.From(a.Definition, a.Alarm)).OrderByDescending(a => a.RaisedAt).ThenBy(a => a.Id, StringComparer.Ordinal)]);
}

/// <summary>One alarm of the list.</summary>
/// <param name="Id">Names the alarm in an acknowledgement, e.g. <c>WTG05.OverPower</c>.</param>
/// <param name="Subject">What it is about: a turbine or a data source.</param>
/// <param name="Condition">What is wrong.</param>
/// <param name="Priority">How important it is.</param>
/// <param name="State">Never <c>Normal</c> here.</param>
/// <param name="Number">Names what the operator saw: send it back with the acknowledgement.</param>
/// <param name="RaisedAt">When it was raised.</param>
/// <param name="EndedAt">When the cause was gone; <c>null</c> while it is there.</param>
public sealed record AlarmResponse(
    string Id, string Subject, AlarmCondition Condition, AlarmPriority Priority, AlarmState State, long Number,
    DateTimeOffset RaisedAt, DateTimeOffset? EndedAt)
{
    internal static AlarmResponse From(AlarmDefinition definition, Alarm alarm)
    {
        var level = definition.Levels[alarm.Level - 1];
        return new(
            definition.Id, definition.Subject, level.Condition, level.Priority, alarm.State, alarm.Number,
            alarm.RaisedAt ?? throw new InvalidOperationException($"The alarm {definition.Id} is in the list and was never raised."), alarm.EndedAt);
    }
}

/// <summary>What the operator acknowledges.</summary>
/// <param name="Number">The <c>number</c> of the alarm as the operator saw it.</param>
public sealed record AcknowledgeRequest(long Number);

/// <summary>A page of the log.</summary>
/// <param name="Lines">The newest first. Empty: there is nothing older.</param>
public sealed record AlarmLogResponse(IReadOnlyList<AlarmLogLineResponse> Lines);

/// <summary>One thing that happened to an alarm.</summary>
/// <param name="Id">Rising. That of the last line of a page is <c>before</c> of the next page.</param>
/// <param name="At">When it happened.</param>
/// <param name="Alarm">The <c>id</c> of the alarm.</param>
/// <param name="Subject">What the alarm is about: a turbine or a data source.</param>
/// <param name="Condition">What was wrong.</param>
/// <param name="Priority">How important it was then.</param>
/// <param name="Transition">What happened.</param>
/// <param name="Number">Which occurrence of the alarm.</param>
/// <param name="User">Who did it, by name; <c>null</c> when it was no person, or from before the SCADA had users.</param>
public sealed record AlarmLogLineResponse(
    long Id, DateTimeOffset At, string Alarm, string Subject, AlarmCondition Condition, AlarmPriority Priority,
    AlarmTransition Transition, long Number, string? User);
