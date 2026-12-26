using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.History.Collecting;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Tests;

/// <summary>What is deleted and what must stay: example K12. Times are hours before now; 48 are kept.</summary>
public sealed class HistoryCleanerTests : IDisposable, IDbContextFactory<HistoryDbContext>
{
    private static readonly DateTimeOffset Now = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-history-");
    private readonly ManualClock _clock = new() { Now = Now };

    public HistoryCleanerTests()
    {
        using var db = Open();
        db.Database.Migrate();
    }

    public void Dispose() => _folder.Delete(recursive: true);

    [Fact]
    public void K12_the_row_that_still_held_at_the_limit_stays()
    {
        Period(1, from: 60, to: 0, ("A", 60), ("A", 55), ("A", 50), ("A", 40), ("B", 60));

        Cleaner().CleanIfDue();

        Assert.Equal([("A", 50), ("A", 40), ("B", 60)], Rows());
    }

    [Fact]
    public void A_newer_row_exactly_at_the_limit_replaces_the_old_one()
    {
        Period(1, from: 60, to: 0, ("A", 60), ("A", 48));

        Cleaner().CleanIfDue();

        Assert.Equal([("A", 48)], Rows());
    }

    [Fact]
    public void Of_two_rows_in_one_millisecond_the_later_stays()
    {
        Period(1, from: 60, to: 0, ("A", 50), ("A", 50));

        Cleaner().CleanIfDue();

        using var db = Open();
        Assert.Equal(2, Assert.Single(db.Changes).Id);
    }

    [Fact]
    public void A_period_that_ended_before_the_limit_goes_with_its_last_rows()
    {
        Period(1, from: 90, to: 70, ("A", 90), ("B", 80));
        Period(2, from: 60, to: 0, ("A", 60));

        Cleaner().CleanIfDue();

        Assert.Equal([("A", 60)], Rows());
        using var db = Open();
        Assert.Equal(2, Assert.Single(db.Periods).Id);
    }

    [Fact]
    public void A_row_does_not_hold_into_the_next_period()
    {
        // The first period reaches over the limit, so its last row is needed although the second one starts with the tag.
        Period(1, from: 60, to: 47, ("A", 60));
        Period(2, from: 46, to: 0, ("A", 46));

        Cleaner().CleanIfDue();

        Assert.Equal([("A", 60), ("A", 46)], Rows());
    }

    [Fact]
    public void A_backlog_is_deleted_in_steps_and_then_once_a_minute()
    {
        // Forty tags, as on the farm: a row finds its successor at once.
        Period(1, from: 100, to: 0, Enumerable.Range(0, (2 * HistoryCleaner.Batch) + 40).Select(i => ($"T{i % 40}", 90 - (i / 1000))).ToArray());
        var cleaner = Cleaner();

        var left = new List<int>();
        for (var second = 0; second < 4; second++)
        {
            _clock.Now = Now.AddSeconds(second);
            cleaner.CleanIfDue();
            left.Add(Rows().Count);
        }

        Assert.Equal([HistoryCleaner.Batch + 40, 40, 40, 40], left);
    }

    [Fact]
    public void A_database_that_fails_does_not_stop_the_server()
    {
        using (var db = Open()) db.Database.ExecuteSqlRaw("DROP TABLE Changes");

        Cleaner().CleanIfDue();
    }

    HistoryDbContext IDbContextFactory<HistoryDbContext>.CreateDbContext() => Open();

    private HistoryDbContext Open() => new(new DbContextOptionsBuilder<HistoryDbContext>()
        .UseSqlite($"Data Source={Path.Combine(_folder.FullName, "history.db")};Pooling=False").Options);

    private HistoryCleaner Cleaner() => new(this, _clock, Options.Create(new HistoryOptions()), NullLogger<HistoryCleaner>.Instance);

    private void Period(long id, double from, double to, params (string Tag, int HoursAgo)[] rows)
    {
        using var db = Open();
        db.Periods.Add(new CollectionPeriod { Id = id, StartedAt = Now.AddHours(-from), LastSeenAt = Now.AddHours(-to) });
        db.SaveChanges();
        foreach (var (tag, hoursAgo) in rows)
        {
            db.Changes.Add(new StoredChange
            {
                PeriodId = id,
                Tag = tag,
                ChangedAt = Now.AddHours(-hoursAgo),
                Value = 1,
                Quality = DataQuality.Good,
                Reason = QualityReason.None,
            });
        }

        db.SaveChanges();
    }

    private List<(string Tag, int HoursAgo)> Rows()
    {
        using var db = Open();
        return db.Changes.OrderBy(c => c.Id).ToList().Select(c => (c.Tag, (int)(Now - c.ChangedAt).TotalHours)).ToList();
    }
}
