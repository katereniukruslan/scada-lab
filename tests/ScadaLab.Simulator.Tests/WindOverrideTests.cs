using ScadaLab.Simulator.Weather;

namespace ScadaLab.Simulator.Tests;

public class WindOverrideTests
{
    [Fact]
    public void Holds_until_released_and_reports_a_change_once()
    {
        var wind = new WindOverride();

        Assert.Null(wind.HeldMs);
        Assert.True(wind.Hold(26));
        Assert.False(wind.Hold(26));     // the same value again: nothing changes
        Assert.True(wind.Hold(2));       // another value is a change
        Assert.Equal(2, wind.HeldMs);
        Assert.True(wind.Release());
        Assert.False(wind.Release());
        Assert.Null(wind.HeldMs);
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(60.1)]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    public void Refuses_a_speed_out_of_range(double ms)
    {
        Assert.False(WindOverride.IsValid(ms));
        Assert.Throws<ArgumentOutOfRangeException>(() => new WindOverride().Hold(ms));
    }

    [Fact]
    public void A_released_wind_goes_on_from_the_held_value()
    {
        // Mean 8 m/s, no spread: the model only decays towards the mean, so the path is exact.
        var model = new WindModel(new WindOptions { MeanMs = 8, StdDevMs = 0, CorrelationTime = TimeSpan.FromSeconds(60) }, new Random(1));

        model.Set(26);
        model.Advance(TimeSpan.FromSeconds(1));

        // One second after the release it is still close to 26, on its way to 8: no jump back to the mean.
        Assert.Equal(8 + 18 * Math.Exp(-1.0 / 60), model.CurrentMs, precision: 9);
    }
}
