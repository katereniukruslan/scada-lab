using Microsoft.EntityFrameworkCore;
using ScadaLab.Acquisition;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Tests;

/// <summary>The tables in a real SQLite file, created by the migrations as on a server (ADR-0042).</summary>
public sealed class HistoryDbContextTests : IDisposable
{
    private const string Power = "WTG01.ActivePower";
    private static readonly DateTimeOffset T0 = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-history-");

    public HistoryDbContextTests()
    {
        using var db = Open();
        db.Database.Migrate();
    }

    public void Dispose() => _folder.Delete(recursive: true);

    [Fact]
    public void A_lost_link_is_read_back_as_it_was_written()
    {
        Write(Change(8, 1000, DataQuality.Bad, QualityReason.CommFailure, readAt: 5));

        using var db = Open();
        var change = Assert.Single(db.Changes);

        Assert.Equal((Power, 1000.0), (change.Tag, change.Value));
        Assert.Equal((DataQuality.Bad, QualityReason.CommFailure), (change.Quality, change.Reason));
        Assert.Equal((At(8), At(5)), (change.ChangedAt, change.SourceTimestamp));
    }

    [Fact]
    public void No_value_stays_no_value_and_does_not_become_0()
    {
        Write(Change(0, null, DataQuality.Bad, QualityReason.NoDataYet, readAt: null));

        using var db = Open();
        var change = Assert.Single(db.Changes);

        Assert.Null(change.Value);
        Assert.Null(change.SourceTimestamp);
    }

    [Fact]
    public void The_database_itself_selects_and_sorts_by_time()
    {
        Write(Change(9, 3), Change(1, 1), Change(5, 2), Change(5, 2.5));

        using var db = Open();
        var query = db.Changes
            .Where(c => c.Tag == Power && c.ChangedAt >= At(5) && c.ChangedAt < At(10))
            .OrderBy(c => c.ChangedAt).ThenBy(c => c.Id)
            .Select(c => c.Value);

        Assert.Equal([2, 2.5, 3], query.ToArray());
    }

    [Fact]
    public void The_model_has_no_change_without_a_migration()
    {
        using var db = Open();

        Assert.False(db.Database.HasPendingModelChanges());
    }

    private void Write(params StoredChange[] changes)
    {
        using var db = Open();
        db.Periods.Add(new CollectionPeriod { Id = 1, StartedAt = T0, LastSeenAt = At(10) });
        db.Changes.AddRange(changes);
        db.SaveChanges();
    }

    private static StoredChange Change(
        double at, double? value, DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None) =>
        Change(at, value, quality, reason, at);

    private static StoredChange Change(double at, double? value, DataQuality quality, QualityReason reason, double? readAt) => new()
    {
        PeriodId = 1,
        Tag = Power,
        ChangedAt = At(at),
        Value = value,
        Quality = quality,
        Reason = reason,
        SourceTimestamp = readAt is double seconds ? At(seconds) : null,
    };

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);

    // No pooling: a closed connection lets go of the file, so the folder can be deleted.
    private HistoryDbContext Open() => new(new DbContextOptionsBuilder<HistoryDbContext>()
        .UseSqlite($"Data Source={Path.Combine(_folder.FullName, "history.db")};Pooling=False").Options);
}
