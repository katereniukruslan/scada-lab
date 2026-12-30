using ScadaLab.Operations.Alarms;

namespace ScadaLab.Operations.Tests;

// The examples M1–M13 of docs/plan/stage-1.md, on the alarm "too much power": level 1 after 15 s, level 2 at once.
public class AlarmRulesTests
{
    private const int Normal = 0;
    private const int AboveRated = 1;
    private const int AboveMaximum = 2;

    private static readonly DateTimeOffset Start = new(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);
    private static readonly AlarmDefinition Definition = new AlarmOptions().OverPowerOf("WTG05");

    private Alarm _alarm = Alarm.Never(Definition);
    private DateTimeOffset _now = Start;

    /// <summary>The cause stays at one level for some seconds, looked at every second and at both ends.</summary>
    private void Hold(int? level, int seconds)
    {
        Look(level);
        for (var second = 0; second < seconds; second++)
        {
            _now += TimeSpan.FromSeconds(1);
            Look(level);
        }
    }

    private void Look(int? level) => _alarm = AlarmRules.Next(Definition, _alarm, level, _now);

    private void Acknowledge() => _alarm = AlarmRules.Acknowledge(_alarm, _alarm.Number) ?? throw new InvalidOperationException("Not acknowledged.");

    private void Restart() => _alarm = Alarm.Restore(Definition, _alarm.State, _alarm.Level, _alarm.Number, _alarm.RaisedAt, _alarm.EndedAt);

    private void AssertAlarm(AlarmState state, int level, long number) =>
        Assert.Equal((state, level, number), (_alarm.State, _alarm.Level, _alarm.Number));

    [Fact]
    public void M1_a_gust_shorter_than_the_delay_is_no_alarm()
    {
        Hold(AboveRated, 14);
        Hold(Normal, 1);
        Hold(AboveRated, 14);

        AssertAlarm(AlarmState.Normal, 0, 0);
    }

    [Fact]
    public void M2_above_rated_for_the_delay_raises_a_low_alarm()
    {
        Hold(AboveRated, 15);

        AssertAlarm(AlarmState.Unacknowledged, AboveRated, 1);
        Assert.Equal(AlarmPriority.Low, Definition.Levels[_alarm.Level - 1].Priority);
        Assert.Equal(Start.AddSeconds(15), _alarm.RaisedAt);
    }

    [Fact]
    public void M3_acknowledged_and_over_leaves_the_list()
    {
        Hold(AboveRated, 15);
        Acknowledge();
        AssertAlarm(AlarmState.Acknowledged, AboveRated, 1);

        Hold(Normal, 15);

        AssertAlarm(AlarmState.Normal, 0, 1);
        Assert.Equal((Start.AddSeconds(15), Start.AddSeconds(30)), (_alarm.RaisedAt, _alarm.EndedAt));
    }

    // [ALARM-3]
    [Fact]
    public void M4_over_but_not_seen_stays_until_acknowledged()
    {
        Hold(AboveRated, 15);
        Hold(Normal, 3600);
        AssertAlarm(AlarmState.ReturnedUnacknowledged, AboveRated, 1);

        Acknowledge();

        AssertAlarm(AlarmState.Normal, 0, 1);
    }

    [Fact]
    public void M5_the_cause_comes_back_before_anyone_looked()
    {
        Hold(AboveRated, 15);
        Hold(Normal, 15);
        Hold(AboveRated, 15);

        AssertAlarm(AlarmState.Unacknowledged, AboveRated, 2);
        Assert.Null(_alarm.EndedAt);
    }

    [Fact]
    public void M6_a_higher_level_asks_again_at_once()
    {
        Hold(AboveRated, 15);
        Acknowledge();

        Look(AboveMaximum);

        AssertAlarm(AlarmState.Unacknowledged, AboveMaximum, 2);
        Assert.Equal(AlarmPriority.High, Definition.Levels[_alarm.Level - 1].Priority);
        Assert.Equal(Start.AddSeconds(15), _alarm.RaisedAt);
    }

    [Fact]
    public void A_lower_level_waits_too_and_does_not_ask_again()
    {
        Look(AboveMaximum);
        Acknowledge();

        Hold(AboveRated, 14);
        AssertAlarm(AlarmState.Acknowledged, AboveMaximum, 1);
        Hold(AboveRated, 1);

        AssertAlarm(AlarmState.Acknowledged, AboveRated, 1);
    }

    [Fact]
    public void Power_that_jumps_over_the_maximum_and_back_is_one_alarm()
    {
        for (var i = 0; i < 20; i++)
        {
            Hold(AboveMaximum, 1);
            Hold(AboveRated, 1);
        }

        AssertAlarm(AlarmState.Unacknowledged, AboveMaximum, 1);
    }

    [Fact]
    public void M7_a_pause_shorter_than_the_delay_does_not_end_it()
    {
        Hold(AboveRated, 15);
        var raised = _alarm;

        Hold(Normal, 14);
        Hold(AboveRated, 1);

        Assert.Equal((raised.State, raised.Number, raised.RaisedAt, raised.EndedAt), (_alarm.State, _alarm.Number, _alarm.RaisedAt, _alarm.EndedAt));
    }

    // [ALARM-2]
    [Fact]
    public void M8_missing_data_does_not_end_an_alarm()
    {
        Hold(AboveRated, 15);

        Hold(null, 3600);

        AssertAlarm(AlarmState.Unacknowledged, AboveRated, 1);
    }

    // [ALARM-2]
    [Fact]
    public void M9_missing_data_starts_the_wait_again()
    {
        Hold(AboveRated, 10);
        Hold(null, 1);
        Hold(AboveRated, 14);
        AssertAlarm(AlarmState.Normal, 0, 0);

        Hold(AboveRated, 1);

        AssertAlarm(AlarmState.Unacknowledged, AboveRated, 1);
    }

    // [ALARM-1]
    [Fact]
    public void M11_an_acknowledgement_of_an_older_occurrence_is_refused()
    {
        Hold(AboveRated, 15);
        Look(AboveMaximum);

        Assert.Null(AlarmRules.Acknowledge(_alarm, 1));
    }

    [Fact]
    public void A_second_acknowledgement_changes_nothing()
    {
        Hold(AboveRated, 15);
        Acknowledge();

        Assert.Same(_alarm, AlarmRules.Acknowledge(_alarm, 1));
    }

    [Fact]
    public void M12_a_restart_keeps_the_acknowledgement()
    {
        Look(AboveMaximum);
        Acknowledge();
        var before = _alarm;

        Restart();
        Hold(null, 5);
        Hold(AboveMaximum, 60);

        Assert.Equal((before.State, before.Level, before.Number, before.RaisedAt), (_alarm.State, _alarm.Level, _alarm.Number, _alarm.RaisedAt));
    }

    [Fact]
    public void M13_a_cause_gone_during_the_restart_ends_after_the_delay()
    {
        Hold(AboveRated, 15);
        Restart();
        Hold(null, 5);

        Hold(Normal, 14);
        AssertAlarm(AlarmState.Unacknowledged, AboveRated, 1);
        Hold(Normal, 1);

        AssertAlarm(AlarmState.ReturnedUnacknowledged, AboveRated, 1);
    }

    [Fact]
    public void The_number_goes_on_after_a_restart()
    {
        Look(AboveMaximum);
        Acknowledge();
        Hold(Normal, 15);
        Restart();

        Look(AboveMaximum);

        AssertAlarm(AlarmState.Unacknowledged, AboveMaximum, 2);
    }
}
