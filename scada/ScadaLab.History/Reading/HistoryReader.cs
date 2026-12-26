using Microsoft.EntityFrameworkCore;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Reading;

/// <summary>Reads what a tag was during a range of time.</summary>
internal sealed class HistoryReader(IDbContextFactory<HistoryDbContext> database)
{
    /// <summary>Whether the history has ever heard of the tag.</summary>
    public bool Knows(string tag)
    {
        using var db = database.CreateDbContext();
        return db.Changes.Any(c => c.Tag == tag);
    }

    /// <summary>
    /// Every value that held at some moment of the range, cut at its edges, in the order of time. Synchronous on purpose:
    /// SQLite has no asynchronous reads (Microsoft.Data.Sqlite documentation, "Async limitations").
    /// </summary>
    public IReadOnlyList<HeldValue> Read(string tag, DateTimeOffset from, DateTimeOffset to)
    {
        using var db = database.CreateDbContext();
        var changes = db.Changes.Where(c => c.Tag == tag);

        // The change that still held at the left edge happened before it.
        var before = changes.Where(c => c.ChangedAt < from).OrderByDescending(c => c.ChangedAt).ThenByDescending(c => c.Id).Take(1);
        var inside = changes.Where(c => c.ChangedAt >= from && c.ChangedAt < to).OrderBy(c => c.ChangedAt).ThenBy(c => c.Id);
        var rows = Rows(before).Concat(Rows(inside)).ToList();
        var ends = db.Periods.Where(p => p.LastSeenAt >= from && p.StartedAt < to).ToDictionary(p => p.Id, p => p.LastSeenAt);

        var held = new List<HeldValue>(rows.Count);
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            if (!ends.TryGetValue(row.PeriodId, out var end))
            {
                continue; // Its period ended before the range began.
            }

            // Until the next change, but not beyond the end of the period (ADR-0042).
            if (i + 1 < rows.Count && rows[i + 1].PeriodId == row.PeriodId)
            {
                end = rows[i + 1].ChangedAt;
            }

            var start = row.ChangedAt < from ? from : row.ChangedAt;
            end = end > to ? to : end;
            if (end > start)
            {
                held.Add(new HeldValue(start, end, row.Value, row.Quality, row.Reason, row.PeriodId));
            }
        }

        return held;
    }

    // Only the columns a chart needs: a day of one tag is about 86,000 rows.
    private static IEnumerable<StoredChange> Rows(IQueryable<StoredChange> changes) => changes
        .Select(c => new StoredChange
        {
            Tag = c.Tag, PeriodId = c.PeriodId, ChangedAt = c.ChangedAt, Value = c.Value, Quality = c.Quality, Reason = c.Reason,
        })
        .AsEnumerable();
}
