using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Collecting;

/// <summary>Deletes what is older than <see cref="HistoryOptions.Retention"/>, a little at a time (ADR-0042).</summary>
internal sealed class HistoryCleaner(
    IDbContextFactory<HistoryDbContext> database, TimeProvider time, IOptions<HistoryOptions> options, ILogger<HistoryCleaner> logger)
{
    /// <summary>Rows looked at in one call: a long backlog must not hold up the next write, which waits for this one.</summary>
    internal const int Batch = 10_000;

    private static readonly TimeSpan Every = TimeSpan.FromMinutes(1);

    private DateTimeOffset _next = DateTimeOffset.MinValue;

    /// <summary>Does nothing until it is due. A database that fails is logged, never thrown.</summary>
    public void CleanIfDue()
    {
        var now = time.GetUtcNow();
        if (now < _next)
        {
            return;
        }

        _next = now + Every;
        try
        {
            if (Clean(now - options.Value.Retention) >= Batch / 2)
            {
                _next = now; // A backlog: go on at the next call.
            }
        }
        catch (Exception exception) // As in the collector: the disk never stops the server.
        {
            logger.LogWarning(exception, "History: cannot delete old rows, trying again in {Every}", Every);
        }
    }

    /// <summary>
    /// A row goes when it says nothing about the time after <paramref name="limit"/>: a newer one replaced it before that,
    /// or its period had ended. The row that still held at the limit stays: the left edge of a chart needs it.
    /// </summary>
    private int Clean(DateTimeOffset limit)
    {
        using var db = database.CreateDbContext();

        // The oldest rows have the lowest ids, so no index on the time alone is needed.
        var oldest = db.Changes.OrderBy(c => c.Id).Take(Batch).Select(c => c.Id);
        var deleted = db.Changes
            .Where(c => oldest.Contains(c.Id) && c.ChangedAt < limit)
            .Where(c =>
                db.Periods.Any(p => p.Id == c.PeriodId && p.LastSeenAt < limit)
                || db.Changes.Any(newer =>
                    newer.Tag == c.Tag && newer.ChangedAt >= c.ChangedAt && newer.ChangedAt <= limit
                    && newer.Id > c.Id && newer.PeriodId == c.PeriodId))
            .ExecuteDelete();

        db.Periods.Where(p => p.LastSeenAt < limit && !db.Changes.Any(c => c.PeriodId == p.Id)).ExecuteDelete();
        return deleted;
    }
}
