using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

public class PowerCurveTests
{
    private readonly PowerCurve _curve = PowerCurve.Default;

    [Theory]
    [InlineData(0.0, 0.0)]        // calm
    [InlineData(2.9, 0.0)]        // just below cut-in
    [InlineData(3.0, 0.0)]        // cut-in: the cubic region starts at exactly 0
    [InlineData(12.0, 3600.0)]    // rated speed: exactly rated power
    [InlineData(20.0, 3600.0)]    // rated region
    [InlineData(24.9, 3600.0)]    // just below cut-out
    [InlineData(25.0, 0.0)]       // cut-out: protective stop
    [InlineData(30.0, 0.0)]       // storm
    public void ActivePowerKw_follows_the_four_regions(double windSpeedMs, double expectedKw)
    {
        Assert.Equal(expectedKw, _curve.ActivePowerKw(windSpeedMs), precision: 6);
    }

    [Fact]
    public void ActivePowerKw_in_the_cubic_region_matches_the_normalised_cube()
    {
        // 3600 * (7.5^3 - 3^3) / (12^3 - 3^3) = 3600 * 394.875 / 1701 ≈ 835.714 kW
        Assert.Equal(835.714, _curve.ActivePowerKw(7.5), precision: 3);
    }

    [Fact]
    public void ActivePowerKw_grows_monotonically_from_cut_in_to_rated()
    {
        var previous = -1.0;
        for (var wind = 3.0; wind <= 12.0; wind += 0.5)
        {
            var power = _curve.ActivePowerKw(wind);
            Assert.True(power > previous, $"Power at {wind} m/s ({power} kW) is not above the previous value ({previous} kW).");
            previous = power;
        }
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(double.NaN)]
    public void ActivePowerKw_rejects_an_impossible_wind_speed_instead_of_returning_zero(double windSpeedMs)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => _curve.ActivePowerKw(windSpeedMs));
    }
}
