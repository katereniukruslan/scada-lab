using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition;
using ScadaLab.Operations.Alarms.Storage;

namespace ScadaLab.Operations.Alarms;

/// <summary>How an acknowledgement ended.</summary>
internal enum AcknowledgeResult
{
    Accepted,

    /// <summary>There is no such alarm.</summary>
    Unknown,

    /// <summary>The number is not the present one: the operator has not seen what is there now.</summary>
    Outdated,
}

/// <summary>The person who acknowledges, as the session names them (ADR-0044).</summary>
internal sealed record AlarmUser(long Id, string Name);

/// <summary>The alarms that ask for something, at one point of their changes.</summary>
/// <param name="Sequence">Grows with every change of the list, starts again when the server restarts. 0: nobody has looked yet.</param>
/// <param name="Alarms">All but <see cref="AlarmState.Normal"/>.</param>
internal sealed record AlarmSnapshot(long Sequence, IReadOnlyList<(AlarmDefinition Definition, Alarm Alarm)> Alarms);

/// <summary>All alarms of the station as they are now, the one place that changes them.</summary>
/// <remarks>
/// Design: a small imperative shell around <see cref="AlarmRules"/>. A look comes from the worker and an acknowledgement
/// from a request, so both take the lock; writing to the disk is not under it.
/// </remarks>
internal sealed class AlarmList(AlarmScan scan, AlarmLog log, TimeProvider time, ILogger<AlarmList> logger)
{
    /// <summary>A longer pause between two looks: the server stood still and nobody watched (as in ADR-0042).</summary>
    internal static readonly TimeSpan StoodStillAfter = TimeSpan.FromSeconds(10);

    private readonly Lock _lock = new();
    private readonly Dictionary<string, (AlarmDefinition Definition, Alarm Alarm)> _alarms = new(StringComparer.Ordinal);
    private Dictionary<string, StoredTransition> _stored = [];
    private DateTimeOffset? _lastLook;
    private long _sequence;
    private TaskCompletionSource _changed = NewSignal();

    /// <summary>Reads the state before the restart. Call once, before the first look.</summary>
    public void Restore() => _stored = log.Open().ToDictionary(t => t.Alarm, StringComparer.Ordinal);

    /// <summary>Compares every alarm with the tags.</summary>
    public void Look(IReadOnlyList<TagValue> tags)
    {
        var causes = scan.Of(tags);
        lock (_lock)
        {
            var before = _sequence;
            var now = time.GetUtcNow();
            var stoodStill = now - _lastLook > StoodStillAfter;
            _lastLook = now;

            foreach (var (definition, level) in causes)
            {
                var alarm = _alarms.TryGetValue(definition.Id, out var known) ? known.Alarm : First(definition);
                // "For 15 s without a break" cannot be said about a time nobody watched: the waits start again.
                if (stoodStill) alarm = AlarmRules.Next(definition, alarm, null, now);
                Change(definition, alarm, AlarmRules.Next(definition, alarm, level, now), now);
            }

            // The first look brings back the alarms from before the restart, without a transition.
            if (_sequence == 0) _sequence = 1;
            if (_sequence != before) Announce();
        }
    }

    /// <summary><paramref name="by"/> has seen the alarm <paramref name="id"/> with this <see cref="Alarm.Number"/>.</summary>
    public AcknowledgeResult Acknowledge(string id, long number, AlarmUser by)
    {
        ArgumentNullException.ThrowIfNull(id);
        ArgumentNullException.ThrowIfNull(by);

        lock (_lock)
        {
            if (!_alarms.TryGetValue(id, out var known)) return AcknowledgeResult.Unknown;
            if (AlarmRules.Acknowledge(known.Alarm, number) is not { } next) return AcknowledgeResult.Outdated;

            var before = _sequence;
            Change(known.Definition, known.Alarm, next, time.GetUtcNow(), by);
            if (_sequence != before) Announce();
            return AcknowledgeResult.Accepted;
        }
    }

    /// <summary>The list as it is now.</summary>
    public AlarmSnapshot Current()
    {
        lock (_lock)
        {
            return new(_sequence, [.. _alarms.Values.Where(a => a.Alarm.State != AlarmState.Normal)]);
        }
    }

    /// <summary>
    /// Waits until the list is newer than <paramref name="sequence"/> and returns it. Several changes in a row may come as
    /// one: the list is whole, so nothing is lost.
    /// </summary>
    public async Task<AlarmSnapshot> NewerThanAsync(long sequence, CancellationToken cancellationToken)
    {
        while (true)
        {
            Task changed;
            lock (_lock) changed = _changed.Task; // Before the look at the list, or a change in between would be missed.

            var current = Current();
            if (current.Sequence > sequence) return current;
            await changed.WaitAsync(cancellationToken);
        }
    }

    private void Announce()
    {
        _changed.SetResult();
        _changed = NewSignal();
    }

    // The one who waits goes on in its own time, not inside our lock.
    private static TaskCompletionSource NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);

    private Alarm First(AlarmDefinition definition) => _stored.Remove(definition.Id, out var last)
        ? Alarm.Restore(definition, last.State, last.Level, last.Number, last.RaisedAt, last.EndedAt)
        : Alarm.Never(definition);

    private void Change(AlarmDefinition definition, Alarm before, Alarm after, DateTimeOffset now, AlarmUser? by = null)
    {
        _alarms[definition.Id] = (definition, after);
        if (AlarmTransitions.Between(before, after) is not { } transition) return;

        _sequence++;
        // An alarm that leaves the list has no level any more; the line says what it was.
        var level = definition.Levels[(after.Level > 0 ? after.Level : before.Level) - 1];
        log.Add(new()
        {
            Alarm = definition.Id,
            Subject = definition.Subject,
            At = now,
            Transition = transition,
            State = after.State,
            Level = after.Level,
            Condition = level.Condition,
            Priority = level.Priority,
            Number = after.Number,
            RaisedAt = after.RaisedAt,
            EndedAt = after.EndedAt,
            UserId = by?.Id,
            UserName = by?.Name,
        });
        logger.LogInformation(
            "Alarm {Alarm}: {Transition}, {Condition}, {Priority}, now {State}", definition.Id, transition, level.Condition, level.Priority, after.State);
    }
}
