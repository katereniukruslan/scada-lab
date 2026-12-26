using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using ScadaLab.Acquisition;
using ScadaLab.History.Collecting;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Tests;

/// <summary>What gets into the file and when: the examples K2–K13 of docs/plan/stage-1.md, with a clock set by hand.</summary>
public sealed class HistoryCollectorTests : IAsyncDisposable
{
    private const string Power = "WTG01.ActivePower";
    private static readonly DateTimeOffset T0 = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-history-");
    private readonly ManualClock _clock = new() { Now = T0 };
    private readonly FakeTags _tags;
    private readonly Disk _disk;
    private HistoryCollector _collector;

    public HistoryCollectorTests()
    {
        _tags = new FakeTags(_clock);
        // A folder that does not exist yet, as on the first start of a server.
        _disk = new Disk(Path.Combine(_folder.FullName, "data", "history.db"));
        _collector = NewCollector();
    }

    public async ValueTask DisposeAsync()
    {
        await _collector.DisposeAsync();
        _folder.Delete(recursive: true);
    }

    [Fact]
    public async Task K6_a_period_starts_with_every_tag_as_it_is()
    {
        _tags.Set(TagValue.NoDataYet(Power, "kW", "WTG01"));

        await CollectAt(1);

        Assert.Equal([(1.0, null, DataQuality.Bad)], Rows());
        Assert.Equal([(1.0, 1.0)], Periods());
    }

    [Fact]
    public async Task K2_an_unchanged_value_is_one_row_and_the_period_goes_on()
    {
        _tags.Set(Good(1000));
        for (var second = 0; second <= 600; second += 5) await CollectAt(second);

        Assert.Equal([(0.0, 1000.0, DataQuality.Good)], Rows());
        Assert.Equal([(0.0, 600.0)], Periods());
    }

    [Fact]
    public async Task K3_K11_changes_are_stored_with_their_own_time_and_in_their_order()
    {
        _tags.Set(Good(1000));
        await CollectAt(0);

        ChangeAt(0.4, Good(1100));
        ChangeAt(0.4, Good(1200));
        ChangeAt(0.8, LostLink(1200));
        await CollectAt(1);

        Assert.Equal(
            [(0.0, 1000.0, DataQuality.Good), (0.4, 1100.0, DataQuality.Good), (0.4, 1200.0, DataQuality.Good), (0.8, 1200.0, DataQuality.Bad)],
            Rows());
        Assert.Equal([(0.0, 1.0)], Periods());
    }

    [Fact]
    public async Task A_change_the_snapshot_already_holds_is_not_stored_twice()
    {
        ChangeAt(0, Good(1000)); // In the queue and in the snapshot.
        await CollectAt(1);
        await CollectAt(2);

        Assert.Equal([(1.0, 1000.0, DataQuality.Good)], Rows());
    }

    [Fact]
    public async Task K5_K7_after_a_restart_a_new_period_begins_and_the_time_between_is_a_gap()
    {
        _tags.Set(Good(1000));
        await CollectAt(0);
        await CollectAt(1);

        // No closing record: the same for a crash and for a clean stop.
        await _collector.DisposeAsync();
        _clock.Now = At(1800);
        _collector = NewCollector();
        await CollectAt(1800);

        Assert.Equal([(0.0, 1.0), (1800.0, 1800.0)], Periods());
        Assert.Equal([(0.0, 1000.0, DataQuality.Good), (1800.0, 1000.0, DataQuality.Good)], Rows());
    }

    [Fact]
    public async Task K8_a_disk_that_fails_for_20_seconds_costs_nothing()
    {
        _tags.Set(Good(0));
        await CollectAt(0);

        _disk.IsBroken = true;
        for (var second = 1; second <= 20; second++)
        {
            ChangeAt(second - 0.5, Good(second));
            await CollectAt(second);
        }

        _disk.IsBroken = false;
        await CollectAt(21);

        Assert.Equal(Enumerable.Range(0, 21).Select(v => (double?)v), Rows().Select(r => r.Value));
        Assert.Equal([(0.0, 21.0)], Periods());
    }

    [Fact]
    public async Task K9_a_disk_that_fails_for_2_minutes_leaves_a_gap()
    {
        _tags.Set(Good(0));
        await CollectAt(0);

        _disk.IsBroken = true;
        for (var second = 1; second <= 120; second++)
        {
            ChangeAt(second - 0.5, Good(second));
            await CollectAt(second);
        }

        _disk.IsBroken = false;
        await CollectAt(121);
        ChangeAt(121.5, Good(500));
        await CollectAt(122);

        Assert.Equal([(0.0, 0.0), (121.0, 122.0)], Periods());
        Assert.Equal([0, 120, 500], Rows().Select(r => r.Value));
    }

    [Fact]
    public async Task A_disk_that_fails_from_the_start_is_tried_until_it_works()
    {
        _disk.IsBroken = true;
        _tags.Set(Good(1000));
        await CollectAt(0);
        await CollectAt(5);

        _disk.IsBroken = false;
        await CollectAt(6);

        Assert.Equal([(6.0, 6.0)], Periods());
        Assert.Equal([(6.0, 1000.0, DataQuality.Good)], Rows());
    }

    [Theory]
    [InlineData(10, 1)]
    [InlineData(10.1, 2)]
    public async Task K13_a_server_that_stood_still_leaves_a_gap(double pause, int periods)
    {
        _tags.Set(Good(1000));
        await CollectAt(0);

        await CollectAt(pause);

        Assert.Equal(periods, Periods().Count);
    }

    private HistoryCollector NewCollector() => new(_tags, _disk, _clock, NullLogger<HistoryCollector>.Instance);

    private async Task CollectAt(double seconds)
    {
        _clock.Now = At(seconds);
        await _collector.CollectAsync();
    }

    private void ChangeAt(double seconds, TagValue value)
    {
        _clock.Now = At(seconds);
        _tags.Set(value);
    }

    private List<(double At, double? Value, DataQuality Quality)> Rows()
    {
        using var db = _disk.Open();
        return db.Changes.OrderBy(c => c.Id).ToList().Select(c => (Seconds(c.ChangedAt), c.Value, c.Quality)).ToList();
    }

    private List<(double From, double To)> Periods()
    {
        using var db = _disk.Open();
        return db.Periods.OrderBy(p => p.Id).ToList().Select(p => (Seconds(p.StartedAt), Seconds(p.LastSeenAt))).ToList();
    }

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);

    private static double Seconds(DateTimeOffset time) => (time - T0).TotalSeconds;

    private static TagValue Good(double value) => new(Power, value, "kW", "WTG01", DataQuality.Good, QualityReason.None, T0, T0);

    private static TagValue LostLink(double value) =>
        new(Power, value, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, T0, T0);

    private sealed class ManualClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; }

        public override DateTimeOffset GetUtcNow() => Now;
    }

    /// <summary>The database file behind a switch: broken, it refuses every connection.</summary>
    private sealed class Disk(string file) : IDbContextFactory<HistoryDbContext>
    {
        public bool IsBroken { get; set; }

        public HistoryDbContext CreateDbContext() => IsBroken ? throw new IOException("The disk is broken.") : Open();

        public HistoryDbContext Open() =>
            new(new DbContextOptionsBuilder<HistoryDbContext>().UseSqlite($"Data Source={file};Pooling=False").Options);
    }
}
