using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

public class TurbineStateTests
{
    private readonly PowerCurve _curve = TestTurbines.Curve(3600);

    [Fact]
    public void Start_has_heartbeat_zero_and_power_from_the_curve()
    {
        var state = TurbineState.Start(windSpeedMs: 12, _curve);

        Assert.Equal(new TurbineState(12, 3600, 0), state);
    }

    [Fact]
    public void Next_increments_the_heartbeat_and_recalculates_power()
    {
        var next = TurbineState.Start(windSpeedMs: 12, _curve).Next(windSpeedMs: 2, _curve);

        Assert.Equal(new TurbineState(2, 0, 1), next);
    }

    [Fact]
    public void The_heartbeat_wraps_from_65535_to_0()
    {
        var last = new TurbineState(8, 0, ushort.MaxValue);

        Assert.Equal(0, last.Next(8, _curve).Heartbeat);
    }

    [Fact]
    public void Next_leaves_the_previous_state_unchanged()
    {
        var start = TurbineState.Start(windSpeedMs: 12, _curve);

        _ = start.Next(windSpeedMs: 2, _curve);

        Assert.Equal(new TurbineState(12, 3600, 0), start);
    }
}
