namespace ScadaLab.Simulator.Turbine;

/// <summary>
/// Idealised power curve of a wind turbine: active power as a function of hub-height wind speed.
/// </summary>
/// <remarks>
/// Four regions (Penn State AERSP 583, "Power curve"; see docs/research/wind-turbine/sources.md):
/// below cut-in — no power; cut-in to rated — power grows with the cube of wind speed;
/// rated to cut-out — rated power, the pitch system spills the excess; from cut-out — protective stop.
/// Simplifications: an ideal cubic shape instead of a measured curve, no restart hysteresis
/// after a cut-out (concept, "Simplifications").
/// Design: a pure function over an interval-based data definition. One branch per region, and the tests
/// check every region boundary plus one value inside a region, because off-by-one bugs live on the boundaries.
/// </remarks>
internal sealed record PowerCurve(
    double CutInMs,
    double RatedMs,
    double CutOutMs,
    double RatedPowerKw)
{
    /// <summary>The stage 0 turbine: 3,600 kW, cut-in 3 m/s, rated 12 m/s, cut-out 25 m/s.</summary>
    public static PowerCurve Default { get; } = new(CutInMs: 3, RatedMs: 12, CutOutMs: 25, RatedPowerKw: 3600);

    public double ActivePowerKw(double windSpeedMs)
    {
        // Precondition (contract): a wind speed that is negative or not a number is a bug in the wind model:
        // fail loudly instead of returning 0 kW, which would look like a real calm (architecture rule 2).
        if (double.IsNaN(windSpeedMs) || windSpeedMs < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(windSpeedMs), windSpeedMs, "Wind speed must be a non-negative number.");
        }

        if (windSpeedMs < CutInMs || windSpeedMs >= CutOutMs)
        {
            return 0;
        }

        if (windSpeedMs >= RatedMs)
        {
            return RatedPowerKw;
        }

        // Normalised cube: exactly 0 at cut-in and exactly rated power at rated speed, no jumps at the edges.
        var cutInCubed = Math.Pow(CutInMs, 3);
        return RatedPowerKw * (Math.Pow(windSpeedMs, 3) - cutInCubed) / (Math.Pow(RatedMs, 3) - cutInCubed);
    }
}
