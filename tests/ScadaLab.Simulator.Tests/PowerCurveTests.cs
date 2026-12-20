using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

public class PowerCurveTests
{
    private readonly PowerCurve _type36 = TestTurbines.Curve(3600);
    private readonly PowerCurve _type42 = TestTurbines.Curve(4200);

    // Expected values: the IEA table interpolated by hand, times rated power / 3,370 kW (ADR-0030, "Verify").
    [Theory]
    [InlineData(0.0, 0.0)]          // calm
    [InlineData(2.9, 0.0)]          // just below cut-in
    [InlineData(3.0, 55.14)]        // cut-in: the first table row, 51.62 kW of 3,370 — a step from 0, as in the table
    [InlineData(5.0, 474.44)]
    [InlineData(7.5, 1618.58)]      // 45 % of rated; the old normalised cube gave 835.71 kW here
    [InlineData(10.0, 3600.0)]      // above 9.81 m/s: rated power
    [InlineData(24.9, 3600.0)]      // just below cut-out
    [InlineData(25.0, 0.0)]         // cut-out: protective stop
    [InlineData(30.0, 0.0)]         // storm
    public void The_3_6_MW_type_follows_the_scaled_IEA_table(double windSpeedMs, double expectedKw)
    {
        Assert.Equal(expectedKw, _type36.ActivePowerKw(windSpeedMs), precision: 2);
    }

    [Theory]
    [InlineData(7.5, 1888.35)]
    [InlineData(10.0, 4200.0)]
    public void The_4_2_MW_type_has_the_same_shape_and_its_own_rating(double windSpeedMs, double expectedKw)
    {
        Assert.Equal(expectedKw, _type42.ActivePowerKw(windSpeedMs), precision: 2);
    }

    [Fact]
    public void Both_types_keep_the_ratio_of_their_ratings_at_every_wind_speed()
    {
        // One shape scaled by rated power (ADR-0030): 4,200 / 3,600 everywhere between cut-in and cut-out.
        for (var wind = 3.0; wind < 25.0; wind += 0.25)
        {
            Assert.Equal(4200.0 / 3600.0, _type42.ActivePowerKw(wind) / _type36.ActivePowerKw(wind), precision: 9);
        }
    }

    [Fact]
    public void ActivePowerKw_grows_monotonically_from_cut_in_to_rated()
    {
        var previous = -1.0;
        for (var wind = 3.0; wind <= 9.75; wind += 0.25)
        {
            var power = _type36.ActivePowerKw(wind);
            Assert.True(power > previous, $"Power at {wind} m/s ({power} kW) is not above the previous value ({previous} kW).");
            previous = power;
        }
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(double.NaN)]
    public void ActivePowerKw_rejects_an_impossible_wind_speed_instead_of_returning_zero(double windSpeedMs)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => _type36.ActivePowerKw(windSpeedMs));
    }

    [Theory]
    [InlineData(2.0, 25.0)]    // cut-in below the first row (3 m/s): the table has no data there
    [InlineData(3.0, 26.0)]    // cut-out above the last row (25 m/s)
    public void A_type_the_table_does_not_cover_cannot_be_built(double cutInMs, double cutOutMs)
    {
        Assert.Throws<ArgumentException>(() => new PowerCurve(3600, cutInMs, cutOutMs, TestTurbines.IeaTable()));
    }

    [Theory]
    [InlineData(0.0, 3.0, 25.0)]     // no rated power
    [InlineData(3600.0, 12.0, 12.0)] // cut-out not above cut-in
    public void A_type_with_impossible_numbers_cannot_be_built(double ratedPowerKw, double cutInMs, double cutOutMs)
    {
        Assert.ThrowsAny<ArgumentException>(() => new PowerCurve(ratedPowerKw, cutInMs, cutOutMs, TestTurbines.IeaTable()));
    }
}
