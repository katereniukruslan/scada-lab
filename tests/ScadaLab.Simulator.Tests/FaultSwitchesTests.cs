using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.ServicePort;

namespace ScadaLab.Simulator.Tests;

public class FaultSwitchesTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 20, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Runs_until_frozen()
    {
        var switches = new FaultSwitches(new FixedClock(T0));

        Assert.False(switches.IsFrozen);
        Assert.Null(switches.FrozenSince);
    }

    [Fact]
    public void Freeze_records_when_and_reports_a_change_once()
    {
        var clock = new FixedClock(T0);
        var switches = new FaultSwitches(clock);

        Assert.True(switches.Freeze());
        clock.Now = T0.AddSeconds(5);
        Assert.False(switches.Freeze());   // idempotent: no second event, the first time stays

        Assert.True(switches.IsFrozen);
        Assert.Equal(T0, switches.FrozenSince);
    }

    [Fact]
    public void Unfreeze_reports_a_change_only_when_frozen()
    {
        var switches = new FaultSwitches(new FixedClock(T0));

        Assert.False(switches.Unfreeze());
        switches.Freeze();
        Assert.True(switches.Unfreeze());
        Assert.False(switches.IsFrozen);
    }

    [Fact]
    public void Power_stays_changed_until_restored_and_reports_a_change_once()
    {
        var switches = new FaultSwitches(new FixedClock(T0));

        Assert.True(switches.ChangePower(70));
        Assert.False(switches.ChangePower(70));
        Assert.True(switches.ChangePower(0));      // 0 % is a turbine that stands in the wind, not "no fault"
        Assert.Equal(0, switches.PowerPercent);
        Assert.True(switches.ChangePower(130));
        Assert.True(switches.RestorePower());
        Assert.False(switches.RestorePower());
        Assert.Null(switches.PowerPercent);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(100)]
    [InlineData(130.1)]
    [InlineData(double.NaN)]
    public void Refuses_a_power_out_of_range_or_that_is_no_change(double percent) =>
        Assert.Throws<ArgumentOutOfRangeException>(() => new FaultSwitches(TimeProvider.System).ChangePower(percent));

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => Now;
    }
}
