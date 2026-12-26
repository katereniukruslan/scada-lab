using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using ScadaLab.Acquisition;
using ScadaLab.History.Reading;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Tests;

/// <summary>The endpoint over a real file: K1, K3, K5, K10, T5 and T7 of docs/plan/stage-1.md. Times are seconds after 10:00.</summary>
public sealed class GetTagHistoryTests : IDisposable, IDbContextFactory<HistoryDbContext>
{
    private const string Power = "WTG01.ActivePower";
    private static readonly DateTimeOffset T0 = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-history-");
    private readonly FakeTags _current = new(TimeProvider.System);

    public GetTagHistoryTests()
    {
        using var db = Open();
        db.Database.Migrate();
        db.Periods.AddRange(
            new CollectionPeriod { Id = 1, StartedAt = At(0), LastSeenAt = At(100) },
            new CollectionPeriod { Id = 2, StartedAt = At(1800), LastSeenAt = At(1900) });
        db.SaveChanges();
        Add(db, 1, 0, 1000);
        Add(db, 1, 5, 1200);
        Add(db, 1, 8, 1200, DataQuality.Bad, QualityReason.CommFailure);
        Add(db, 1, 60, 1300);
        Add(db, 1, 50, 7, tag: "WTG02.ActivePower");
        Add(db, 2, 1800, 1500);
    }

    public void Dispose() => _folder.Delete(recursive: true);

    [Fact]
    public void K1_K3_a_change_holds_until_the_next_one()
    {
        Assert.Equal(
            [(0, 5, 1000, DataQuality.Good), (5, 8, 1200, DataQuality.Good), (8, 60, 1200, DataQuality.Bad), (60, 90, 1300, DataQuality.Good)],
            Spans(0, 90));
    }

    [Fact]
    public void K5_the_last_change_does_not_hold_beyond_its_period()
    {
        Assert.Equal([(70, 100, 1300, DataQuality.Good), (1800, 1900, 1500, DataQuality.Good)], Spans(70, 3600));
        Assert.Empty(Spans(200, 1000));
    }

    [Fact]
    public void K10_T5_the_first_span_starts_at_the_left_edge()
    {
        Assert.Equal([(6, 7, 1200, DataQuality.Good)], Spans(6, 7));
    }

    [Fact]
    public void A_time_with_another_offset_is_answered_in_UTC()
    {
        var warsaw = At(0).ToOffset(TimeSpan.FromHours(1));

        var response = Assert.IsType<Ok<TagHistoryResponse>>(Get(Power, warsaw, warsaw.AddSeconds(5)).Result).Value!;

        Assert.Equal((At(0), TimeSpan.Zero), (response.From, response.From.Offset));
        Assert.Equal(1000, Assert.Single(response.Spans).Min);
    }

    [Fact]
    public void T7_an_unknown_tag_is_404_and_a_new_one_has_no_history_yet()
    {
        _current.Set(TagValue.NoDataYet("WTG09.ActivePower", "kW", "WTG09"));

        Assert.Equal(404, Status(Get("WTG99.ActivePower", At(0), At(1))));
        Assert.Empty(Assert.IsType<Ok<TagHistoryResponse>>(Get("WTG09.ActivePower", At(0), At(1)).Result).Value!.Spans);
    }

    [Theory]
    [InlineData(5, 5, null)]
    [InlineData(5, 4, null)]
    [InlineData(0, 5, 0)]
    [InlineData(0, 5, 5001)]
    public void A_range_or_a_number_that_makes_no_sense_is_400(double from, double to, int? points)
    {
        Assert.Equal(400, Status(Get(Power, At(from), At(to), points)));
    }

    [Fact]
    public void A_file_that_cannot_be_read_is_503()
    {
        using (var db = Open()) db.Database.ExecuteSqlRaw("DROP TABLE Changes");

        Assert.Equal(503, Status(Get(Power, At(0), At(1))));
    }

    HistoryDbContext IDbContextFactory<HistoryDbContext>.CreateDbContext() => Open();

    private HistoryDbContext Open() => new(new DbContextOptionsBuilder<HistoryDbContext>()
        .UseSqlite($"Data Source={Path.Combine(_folder.FullName, "history.db")};Pooling=False").Options);

    private Results<Ok<TagHistoryResponse>, ProblemHttpResult> Get(string tag, DateTimeOffset from, DateTimeOffset to, int? points = null) =>
        HistoryApi.GetTagHistory(tag, from, to, points, new HistoryReader(this), _current, NullLogger<HistoryReader>.Instance);

    private List<(double From, double To, double? Value, DataQuality Quality)> Spans(double from, double to) =>
        Assert.IsType<Ok<TagHistoryResponse>>(Get(Power, At(from), At(to)).Result).Value!.Spans
            .Select(s => ((s.From - T0).TotalSeconds, (s.To - T0).TotalSeconds, s.Min, s.Quality)).ToList();

    private static int Status(Results<Ok<TagHistoryResponse>, ProblemHttpResult> result) =>
        Assert.IsType<ProblemHttpResult>(result.Result).StatusCode;

    // One by one: the order of the ids is the order of the changes.
    private static void Add(
        HistoryDbContext db, long period, double at, double value,
        DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None, string tag = Power)
    {
        db.Changes.Add(new StoredChange { PeriodId = period, Tag = tag, ChangedAt = At(at), Value = value, Quality = quality, Reason = reason });
        db.SaveChanges();
    }

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);
}
