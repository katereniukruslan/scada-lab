using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Collecting;

/// <summary>
/// Writes every tag change to the history, and keeps the collection periods honest: a period covers only the time in
/// which no change can have been missed (ADR-0042).
/// </summary>
/// <remarks>
/// It subscribes when it is created and before it takes a snapshot, so no change falls in between (the same order as for
/// a client of the hub, ADR-0006). It has state and is not thread-safe: one caller at a time.
/// </remarks>
internal sealed class HistoryCollector : IAsyncDisposable
{
    /// <summary>How long changes wait for a disk that refuses them. Then they are dropped, and the loss is a gap.</summary>
    internal static readonly TimeSpan GiveUpAfter = TimeSpan.FromSeconds(60);

    /// <summary>
    /// A longer pause between two calls means the server itself stood still: a paused container, a sleeping machine.
    /// Nobody polled meanwhile. Our choice: ten times the period of the calls.
    /// </summary>
    internal static readonly TimeSpan StoodStillAfter = TimeSpan.FromSeconds(10);

    private readonly ITagValues _values;
    private readonly IDbContextFactory<HistoryDbContext> _database;
    private readonly TimeProvider _time;
    private readonly ILogger<HistoryCollector> _logger;

    private readonly CancellationTokenSource _unsubscribe = new();
    private readonly IAsyncEnumerator<IReadOnlyList<TagChange>> _changes;
    private Task<bool> _next;

    private readonly List<TagChange> _waiting = [];
    private long? _periodId; // null: no period is open, the next successful write starts one.
    private long _snapshotSequence;
    private DateTimeOffset? _failingSince;
    private DateTimeOffset? _lastCall;

    public HistoryCollector(
        ITagValues values, IDbContextFactory<HistoryDbContext> database, TimeProvider time, ILogger<HistoryCollector> logger)
    {
        (_values, _database, _time, _logger) = (values, database, time, logger);
        _changes = values.Changes(TimeSpan.Zero, _unsubscribe.Token).GetAsyncEnumerator(_unsubscribe.Token);
        _next = _changes.MoveNextAsync().AsTask(); // Starts the subscription.
    }

    /// <summary>Writes what has changed since the last call. A database that fails is logged, never thrown.</summary>
    public async Task CollectAsync()
    {
        var now = _time.GetUtcNow();
        await TakeChangesAsync();

        if (_periodId is not null && now - _lastCall > StoodStillAfter)
        {
            _logger.LogWarning("History: nothing was collected from {From:O} to {To:O}, the server stood still", _lastCall, now);
            EndPeriod();
        }

        try
        {
            if (_periodId is long period)
            {
                Continue(period, now);
            }
            else
            {
                Start(now);
            }

            if (_failingSince is not null)
            {
                _logger.LogInformation("History: writing again");
            }

            _failingSince = null;
        }
        catch (Exception exception) // The recovery point of the module: whatever the disk does, live data goes on.
        {
            Failed(exception, now);
        }

        // Not `now`: a write that took long is no standstill, the changes were queued meanwhile.
        _lastCall = _time.GetUtcNow();
    }

    private async Task TakeChangesAsync()
    {
        while (_next.IsCompleted && await _next)
        {
            _waiting.AddRange(_changes.Current);
            _next = _changes.MoveNextAsync().AsTask();
        }
    }

    /// <summary>A new period: every tag as it is now. Changes that came before are in the snapshot or belong to the gap.</summary>
    private void Start(DateTimeOffset now)
    {
        _waiting.Clear();
        var snapshot = _values.Snapshot();

        using var db = _database.CreateDbContext();
        if (Path.GetDirectoryName(db.Database.GetDbConnection().DataSource) is { Length: > 0 } folder)
        {
            Directory.CreateDirectory(folder);
        }

        db.Database.Migrate();
        using var transaction = db.Database.BeginTransaction();
        var period = new CollectionPeriod { StartedAt = now, LastSeenAt = now };
        db.Periods.Add(period);
        db.SaveChanges(); // The database gives the period its id.
        db.Changes.AddRange(snapshot.Tags.Select(tag => Row(period.Id, now, tag)));
        db.SaveChanges();
        transaction.Commit();

        _periodId = period.Id;
        _snapshotSequence = snapshot.Sequence;
        _logger.LogInformation("History: collecting {Tags} tags since {Start:O}", snapshot.Tags.Count, now);
    }

    private void Continue(long period, DateTimeOffset now)
    {
        var changes = _waiting.Where(c => c.Sequence > _snapshotSequence).ToList();
        var seen = changes.Select(c => c.ChangedAt).Append(now).Max();

        using var db = _database.CreateDbContext();
        using var transaction = db.Database.BeginTransaction();
        db.Changes.AddRange(changes.Select(c => Row(period, c.ChangedAt, c.Value)));
        db.SaveChanges();
        // Also without a change: silence means "unchanged" only while somebody is listening.
        db.Periods.Where(p => p.Id == period).ExecuteUpdate(set => set.SetProperty(p => p.LastSeenAt, seen));
        transaction.Commit();

        _waiting.Clear();
    }

    private void Failed(Exception exception, DateTimeOffset now)
    {
        if (_failingSince is null)
        {
            _failingSince = now;
            _logger.LogWarning(exception, "History: cannot write, trying again every second");
        }

        if (_periodId is not null && now - _failingSince >= GiveUpAfter)
        {
            _logger.LogError(exception, "History: {Changes} changes since {Since:O} are lost", _waiting.Count, _failingSince);
            EndPeriod();
        }
    }

    /// <summary>The period ends where it was last written; there is nothing to write now.</summary>
    private void EndPeriod()
    {
        _periodId = null;
        _waiting.Clear();
    }

    private static StoredChange Row(long period, DateTimeOffset changedAt, TagValue tag) => new()
    {
        PeriodId = period,
        Tag = tag.Name,
        ChangedAt = changedAt,
        Value = tag.Value,
        Quality = tag.Quality,
        Reason = tag.Reason,
        SourceTimestamp = tag.SourceTimestamp,
    };

    public async ValueTask DisposeAsync()
    {
        await _unsubscribe.CancelAsync();
        try
        {
            await _next;
        }
        catch (OperationCanceledException)
        {
            // Our own cancellation: the only way to end a subscription that is waiting.
        }

        await _changes.DisposeAsync();
        _unsubscribe.Dispose();
    }
}
