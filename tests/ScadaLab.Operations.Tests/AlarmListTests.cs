using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.Operations.Alarms;
using ScadaLab.Operations.Alarms.Api;
using ScadaLab.Operations.Alarms.Storage;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.Tests;

/// <summary>The alarms of the shipped farm, 8 turbines behind one gateway, with their log in a real SQLite file (ADR-0043).</summary>
public sealed class AlarmListTests : IDisposable
{
    private const string OverPower = "WTG05.OverPower";
    private static readonly AlarmUser Anna = new(1, "Anna Nowak");
    private static readonly DateTimeOffset T0 = new(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-alarms-");
    private readonly ManualClock _clock = new() { Now = T0 };
    private readonly Disk _disk;
    private readonly ServiceProvider _station;
    private readonly Dictionary<string, TagValue> _tags = [];
    private AlarmLog _log;
    private AlarmList _alarms;

    public AlarmListTests()
    {
        var configuration = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", "appsettings.Farm.json"))
            .Build();
        _station = new ServiceCollection().AddPlantStructure(configuration).BuildServiceProvider();
        // A folder that does not exist yet, as on the first start of a server.
        _disk = new Disk(Path.Combine(_folder.FullName, "data", "alarms.db"));
        for (var turbine = 1; turbine <= 8; turbine++) Set($"WTG0{turbine}", QualityReason.None);
        (_log, _alarms) = Start();
    }

    public void Dispose()
    {
        _station.Dispose();
        _folder.Delete(recursive: true);
    }

    [Fact]
    public void Every_transition_is_a_line_with_its_time_and_priority()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);
        Assert.Equal(AcknowledgeResult.Accepted, _alarms.Acknowledge(OverPower, 1, Anna));
        Set("WTG05", QualityReason.None);
        Run(16);

        Assert.Equal(
            [
                (0.0, AlarmTransition.Raised, AlarmState.Unacknowledged, AlarmPriority.High),
                (1.0, AlarmTransition.Acknowledged, AlarmState.Acknowledged, AlarmPriority.High),
                (16.0, AlarmTransition.Ended, AlarmState.Normal, AlarmPriority.High),
            ],
            Lines(OverPower));
        Assert.Empty(_alarms.Current().Alarms);
    }

    [Fact]
    public void M10_a_silent_gateway_is_one_alarm()
    {
        for (var turbine = 1; turbine <= 8; turbine++) Set($"WTG0{turbine}", QualityReason.CommFailure);
        Run(60);

        Assert.Equal("TurbineGateway.Silent", Assert.Single(_alarms.Current().Alarms).Definition.Id);
    }

    [Fact]
    public void M12_a_restart_keeps_the_acknowledgement_and_writes_no_line()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);
        _alarms.Acknowledge(OverPower, 1, Anna);
        Run(1);

        _clock.Now += TimeSpan.FromHours(1);
        (_log, _alarms) = Start();
        Set("WTG05", QualityReason.NoDataYet);
        Run(3);
        Set("WTG05", QualityReason.None, level: 2);
        Run(60);

        var (_, alarm) = Assert.Single(_alarms.Current().Alarms);
        Assert.Equal((AlarmState.Acknowledged, 1L, T0), (alarm.State, alarm.Number, alarm.RaisedAt));
        Assert.Equal(2, Lines(OverPower).Length);
    }

    [Fact]
    public void An_acknowledgement_needs_the_present_number_of_a_known_alarm()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);

        Assert.Equal(AcknowledgeResult.Outdated, _alarms.Acknowledge(OverPower, 0, Anna));
        Assert.Equal(AcknowledgeResult.Unknown, _alarms.Acknowledge("WTG99.OverPower", 1, Anna));
        Assert.Equal(AlarmState.Unacknowledged, Assert.Single(_alarms.Current().Alarms).Alarm.State);
    }

    [Fact]
    public void A_disk_that_fails_for_a_while_loses_no_line()
    {
        Run(1);
        _disk.IsBroken = true;
        Set("WTG05", QualityReason.None, level: 2);
        Run(5);
        Assert.Single(_alarms.Current().Alarms);
        _alarms.Acknowledge(OverPower, 1, Anna);
        Run(5);
        Assert.False(_log.Written.TryRead(out _)); // Nobody is sent to read what is not there.

        _disk.IsBroken = false;
        Run(1);

        Assert.Equal([AlarmTransition.Raised, AlarmTransition.Acknowledged], Lines(OverPower).Select(l => l.Transition));
        Assert.True(_log.Written.TryRead(out _));
        Run(5);
        Assert.False(_log.Written.TryRead(out _)); // Nothing new.
    }

    [Fact]
    public void Without_a_log_the_alarms_still_work()
    {
        _disk.IsBroken = true;
        (_log, _alarms) = Start();
        Set("WTG05", QualityReason.None, level: 2);
        Run(5);

        Assert.Single(_alarms.Current().Alarms);
    }

    [Fact]
    public void A_time_nobody_watched_does_not_count_as_a_delay()
    {
        Set("WTG05", QualityReason.None, level: 1);
        Run(5);
        _clock.Now += TimeSpan.FromHours(1); // A sleeping laptop.
        Run(14);
        Assert.Empty(_alarms.Current().Alarms);

        Run(2);

        Assert.Single(_alarms.Current().Alarms);
    }

    [Fact]
    public void Old_lines_go_but_the_present_state_stays()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);
        _alarms.Acknowledge(OverPower, 1, Anna);
        Run(1);

        _clock.Now += TimeSpan.FromDays(91);
        Run(1);

        Assert.Equal([AlarmTransition.Acknowledged], Lines(OverPower).Select(l => l.Transition));
    }

    [Fact]
    public void The_list_is_unknown_before_the_first_look_and_moves_only_with_a_change()
    {
        Assert.Equal(503, Assert.IsType<ProblemHttpResult>(AlarmsApi.GetAlarms(_alarms).Result).StatusCode);

        Run(1);
        var first = _alarms.Current().Sequence;
        Assert.Equal(1, first);
        Run(30);
        Assert.Equal(first, _alarms.Current().Sequence);
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);

        var list = Assert.IsType<Ok<AlarmListResponse>>(AlarmsApi.GetAlarms(_alarms).Result).Value!;
        Assert.Equal(first + 1, list.Sequence);
        var alarm = Assert.Single(list.Alarms);
        Assert.Equal((OverPower, "WTG05", AlarmCondition.AboveMaximum, AlarmPriority.High), (alarm.Id, alarm.Subject, alarm.Condition, alarm.Priority));
    }

    [Fact]
    public async Task The_first_hub_list_waits_for_a_scan_even_when_no_alarm_is_active()
    {
        var first = _alarms.NewerThanAsync(0, CancellationToken.None);
        Assert.False(first.IsCompleted);
        Run(1);
        var list = await first.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal(1, list.Sequence);
        Assert.Empty(list.Alarms);
    }

    [Fact]
    public async Task Whoever_waits_for_the_list_gets_every_change()
    {
        Run(1);
        var next = _alarms.NewerThanAsync(_alarms.Current().Sequence, CancellationToken.None);
        Run(5);
        Assert.False(next.IsCompleted);

        Set("WTG05", QualityReason.None, level: 2);
        Run(1);
        var raised = await next.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Single(raised.Alarms);

        _alarms.Acknowledge(OverPower, 1, Anna);
        var acknowledged = await _alarms.NewerThanAsync(raised.Sequence, CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(5));
        Assert.Equal(AlarmState.Acknowledged, Assert.Single(acknowledged.Alarms).Alarm.State);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_nonpositive_number_cannot_acknowledge_an_alarm_that_never_occurred(long number)
    {
        // ALARM-1: the initial zero belongs to the rules, never to an operator.
        Run(1);
        var session = new ClaimsPrincipal(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, "1"), new(ClaimTypes.Name, "Anna Nowak")]));
        var response = AlarmsApi.AcknowledgeAlarm(OverPower, new(number), session, _alarms);

        Assert.Equal(400, Assert.IsType<ProblemHttpResult>(response.Result).StatusCode);
        Assert.Empty(_alarms.Current().Alarms);
    }

    [Fact]
    public void An_acknowledgement_is_204_404_or_409()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);

        var session = new ClaimsPrincipal(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, "1"), new(ClaimTypes.Name, "Anna Nowak")]));

        Assert.Equal(404, Assert.IsType<ProblemHttpResult>(AlarmsApi.AcknowledgeAlarm("WTG99.OverPower", new(1), session, _alarms).Result).StatusCode);
        Assert.Equal(409, Assert.IsType<ProblemHttpResult>(AlarmsApi.AcknowledgeAlarm(OverPower, new(7), session, _alarms).Result).StatusCode);
        Assert.IsType<NoContent>(AlarmsApi.AcknowledgeAlarm(OverPower, new(1), session, _alarms).Result);
    }

    [Fact]
    public void The_log_is_read_from_the_newest_line_page_by_page()
    {
        Set("WTG05", QualityReason.None, level: 2);
        Run(1);
        _alarms.Acknowledge(OverPower, 1, Anna);
        Set("WTG05", QualityReason.None);
        Run(16);

        var first = ReadLog(null, 2);
        var second = ReadLog(first[^1].Id, 2);

        Assert.Equal([AlarmTransition.Ended, AlarmTransition.Acknowledged], first.Select(l => l.Transition));
        Assert.Equal([AlarmTransition.Raised], second.Select(l => l.Transition));
        Assert.All(first, line => Assert.Equal(("WTG05", AlarmCondition.AboveMaximum), (line.Subject, line.Condition)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(501)]
    public void A_limit_that_makes_no_sense_is_400(int limit) =>
        Assert.Equal(400, Assert.IsType<ProblemHttpResult>(AlarmsApi.GetAlarmLog(null, limit, _log, NullLogger<AlarmLog>.Instance).Result).StatusCode);

    [Fact]
    public void The_model_has_no_change_without_a_migration()
    {
        using var db = _disk.Open();

        Assert.False(db.Database.HasPendingModelChanges());
    }

    private IReadOnlyList<AlarmLogLineResponse> ReadLog(long? before, int limit) =>
        Assert.IsType<Ok<AlarmLogResponse>>(AlarmsApi.GetAlarmLog(before, limit, _log, NullLogger<AlarmLog>.Instance).Result).Value!.Lines;

    private (AlarmLog Log, AlarmList Alarms) Start()
    {
        var options = Options.Create(new AlarmOptions());
        var log = new AlarmLog(_disk, _clock, options, NullLogger<AlarmLog>.Instance);
        var alarms = new AlarmList(
            new AlarmScan(_station.GetRequiredService<TurbinePowerCurves>(), options), log, _clock, NullLogger<AlarmList>.Instance);
        alarms.Restore();
        return (log, alarms);
    }

    /// <summary>What the worker does, once a second.</summary>
    private void Run(int seconds)
    {
        for (var second = 0; second < seconds; second++)
        {
            _alarms.Look([.. _tags.Values]);
            _log.Write();
            _clock.Now += TimeSpan.FromSeconds(1);
        }
    }

    private void Set(string turbine, QualityReason reason, double level = 0)
    {
        var quality = reason == QualityReason.None ? DataQuality.Good : DataQuality.Bad;
        bool hasValue = reason != QualityReason.NoDataYet;
        DateTimeOffset? time = hasValue ? _clock.Now : null;
        _tags[$"{turbine}.ActivePower"] = new($"{turbine}.ActivePower", hasValue ? 1000 : null, "kW", "TurbineGateway", quality, reason, time, time);
        _tags[$"{turbine}.OverPower"] = new($"{turbine}.OverPower", hasValue ? level : null, "", "TurbineGateway", quality, reason, time, time);
    }

    private (double At, AlarmTransition Transition, AlarmState State, AlarmPriority Priority)[] Lines(string alarm)
    {
        using var db = _disk.Open();
        return [.. db.Transitions.Where(t => t.Alarm == alarm).OrderBy(t => t.Id).AsEnumerable()
            .Select(t => ((t.At - T0).TotalSeconds, t.Transition, t.State, t.Priority))];
    }

    private sealed class ManualClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; }

        public override DateTimeOffset GetUtcNow() => Now;
    }

    // No pooling: a closed connection lets go of the file, so the folder can be deleted.
    private sealed class Disk(string file) : IDbContextFactory<AlarmDbContext>
    {
        public bool IsBroken { get; set; }

        public AlarmDbContext CreateDbContext() => IsBroken ? throw new IOException("The disk is broken.") : Open();

        public AlarmDbContext Open() =>
            new(new DbContextOptionsBuilder<AlarmDbContext>().UseSqlite($"Data Source={file};Pooling=False").Options);
    }
}
