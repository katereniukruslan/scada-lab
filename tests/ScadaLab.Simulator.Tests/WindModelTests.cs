using ScadaLab.Simulator.Weather;

namespace ScadaLab.Simulator.Tests;

public class WindModelTests
{
    private static readonly TimeSpan OneSecond = TimeSpan.FromSeconds(1);

    [Fact]
    public void The_same_seed_gives_the_same_wind()
    {
        var options = new WindOptions();
        var first = new WindModel(options, new Random(42));
        var second = new WindModel(options, new Random(42));

        for (var i = 0; i < 100; i++)
        {
            first.Advance(OneSecond);
            second.Advance(OneSecond);
            Assert.Equal(first.CurrentMs, second.CurrentMs);
        }
    }

    [Fact]
    public void Without_randomness_the_wind_returns_to_the_mean_exponentially()
    {
        // StdDevMs = 0 removes the random part: what is left is the pull back to the mean.
        var options = new WindOptions { MeanMs = 8, StdDevMs = 0, InitialMs = 20, CorrelationTime = TimeSpan.FromSeconds(60) };
        var wind = new WindModel(options, new Random(1));

        // After one correlation time the deviation 20 − 8 = 12 shrinks e times: 8 + 12 / e ≈ 12.4146.
        wind.Advance(TimeSpan.FromSeconds(60));
        var afterOneCorrelationTime = wind.CurrentMs;

        Assert.Equal(8 + 12 / Math.E, afterOneCorrelationTime, precision: 6);
    }

    [Fact]
    public void Over_a_long_run_the_mean_and_spread_match_the_settings()
    {
        var options = new WindOptions { MeanMs = 8, StdDevMs = 2, CorrelationTime = TimeSpan.FromSeconds(60) };
        var wind = new WindModel(options, new Random(7));

        // About 55 hours of one-second steps: long enough compared with the 60 s correlation time.
        const int steps = 200_000;
        double sum = 0, sumOfSquares = 0;
        for (var i = 0; i < steps; i++)
        {
            wind.Advance(OneSecond);
            var value = wind.CurrentMs;
            sum += value;
            sumOfSquares += value * value;
        }

        var mean = sum / steps;
        var stdDev = Math.Sqrt(sumOfSquares / steps - mean * mean);
        Assert.InRange(mean, 7.7, 8.3);
        Assert.InRange(stdDev, 1.7, 2.3);
    }

    [Fact]
    public void The_wind_never_goes_negative()
    {
        // A low mean with a large spread would often go below zero without the clipping.
        var options = new WindOptions { MeanMs = 1, StdDevMs = 3, CorrelationTime = TimeSpan.FromSeconds(5) };
        var wind = new WindModel(options, new Random(3));

        for (var i = 0; i < 10_000; i++)
        {
            wind.Advance(OneSecond);
            Assert.True(wind.CurrentMs >= 0);
        }
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_step_that_is_not_positive_is_rejected(int seconds)
    {
        var wind = new WindModel(new WindOptions(), new Random(1));

        Assert.Throws<ArgumentOutOfRangeException>(() => wind.Advance(TimeSpan.FromSeconds(seconds)));
    }
}
