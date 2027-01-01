using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.Json.Serialization;

namespace ScadaLab.Operations.Alarms.Api;

// ADR-0015: describe the exact Int64 bounds without converting long.MaxValue to a double.
internal sealed class PositiveCounterAttribute() : RangeAttribute(typeof(long), "1", long.MaxValue.ToString(CultureInfo.InvariantCulture));

/// <summary>All alarms that ask for something, as <c>GET /api/v1/alarms</c> and the hub send them.</summary>
/// <param name="Sequence">
/// Grows with every change of the list. Of two lists of one connection the greater one is newer; after a restart of the server it
/// starts again (ADR-0043).
/// </param>
/// <param name="Alarms">Active, or over and not acknowledged. The newest first.</param>
public sealed record AlarmListResponse(
    [property: PositiveCounter] long Sequence, IReadOnlyList<AlarmResponse> Alarms)
{
    internal static AlarmListResponse From(AlarmSnapshot snapshot)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(snapshot.Sequence);
        return new(snapshot.Sequence, [.. snapshot.Alarms.Select(a => AlarmResponse.From(a.Definition, a.Alarm)).OrderByDescending(a => a.RaisedAt).ThenBy(a => a.Id, StringComparer.Ordinal)]);
    }
}

/// <summary>One occurrence visible to operators. Only a returned occurrence has an end time (ALARM-3, ADR-0043).</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "state")]
[JsonDerivedType(typeof(Unacknowledged), nameof(AlarmState.Unacknowledged))]
[JsonDerivedType(typeof(Acknowledged), nameof(AlarmState.Acknowledged))]
[JsonDerivedType(typeof(ReturnedUnacknowledged), nameof(AlarmState.ReturnedUnacknowledged))]
public abstract record AlarmResponse(
    string Id, string Subject, AlarmCondition Condition, AlarmPriority Priority,
    [property: PositiveCounter] long Number, DateTimeOffset RaisedAt)
{
    public sealed record Unacknowledged(
        string Id, string Subject, AlarmCondition Condition, AlarmPriority Priority, long Number, DateTimeOffset RaisedAt)
        : AlarmResponse(Id, Subject, Condition, Priority, Number, RaisedAt);

    public sealed record Acknowledged(
        string Id, string Subject, AlarmCondition Condition, AlarmPriority Priority, long Number, DateTimeOffset RaisedAt)
        : AlarmResponse(Id, Subject, Condition, Priority, Number, RaisedAt);

    public sealed record ReturnedUnacknowledged(
        string Id, string Subject, AlarmCondition Condition, AlarmPriority Priority, long Number, DateTimeOffset RaisedAt,
        DateTimeOffset EndedAt)
        : AlarmResponse(Id, Subject, Condition, Priority, Number, RaisedAt);

    internal static AlarmResponse From(AlarmDefinition definition, Alarm alarm)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(alarm.Number);
        if (alarm.State == AlarmState.Normal || alarm.RaisedAt is not { } raisedAt)
            throw new InvalidOperationException($"Alarm {definition.Id} has no current occurrence.");

        var level = definition.Levels[alarm.Level - 1];
        return (alarm.State, alarm.EndedAt) switch
        {
            (AlarmState.Unacknowledged, null) =>
                new Unacknowledged(definition.Id, definition.Subject, level.Condition, level.Priority, alarm.Number, raisedAt),
            (AlarmState.Acknowledged, null) =>
                new Acknowledged(definition.Id, definition.Subject, level.Condition, level.Priority, alarm.Number, raisedAt),
            (AlarmState.ReturnedUnacknowledged, { } endedAt) =>
                new ReturnedUnacknowledged(definition.Id, definition.Subject, level.Condition, level.Priority, alarm.Number, raisedAt, endedAt),
            _ => throw new InvalidOperationException($"Alarm {definition.Id} has an inconsistent state and end time."),
        };
    }
}

/// <summary>What the operator acknowledges.</summary>
/// <param name="Number">The <c>number</c> of the alarm as the operator saw it.</param>
public sealed record AcknowledgeRequest([property: PositiveCounter] long Number);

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
