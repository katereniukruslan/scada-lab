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

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => Now;
    }
}
