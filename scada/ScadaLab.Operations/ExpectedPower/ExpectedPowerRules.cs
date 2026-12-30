using ScadaLab.Acquisition;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.ExpectedPower;

/// <summary>How much power a turbine should give at the wind it has now (ADR-0040).</summary>
/// <remarks>
/// Design: functional core. A value in, calculated tags out, no time and no state, so every rule is a plain test.
/// It only informs: less power than expected is lost energy, not a danger, so nothing here is an alarm.
/// </remarks>
internal static class ExpectedPowerRules
{
    public const string Expected = "ExpectedPower";

    /// <summary>The lowest power that is still normal at this wind.</summary>
    public const string Minimum = "ExpectedPowerMin";

    /// <param name="turbine">The turbine and its power curve.</param>
    /// <param name="wind">Its wind speed, m/s.</param>
    /// <param name="options">The allowed shortfall.</param>
    public static IReadOnlyList<TagValue> At(TurbinePowerCurve turbine, TagValue wind, ExpectedPowerOptions options)
    {
        double? expected = wind.Value is double speed ? turbine.Curve.ExpectedPowerKw(speed) : null;

        return
        [
            Calculated(turbine, Expected, expected, wind),
            Calculated(turbine, Minimum, expected * (1 - options.AllowedShortfallPercent / 100), wind),
        ];
    }

    // As good and as old as the wind it comes from. The source is the source of the wind, not this module: when a gateway
    // falls silent, its calculated tags belong to the same silence (ADR-0002, D9).
    private static TagValue Calculated(TurbinePowerCurve turbine, string name, double? value, TagValue wind) =>
        new($"{turbine.Id}.{name}", value, "kW", wind.Source, wind.Quality, wind.Reason, wind.SourceTimestamp, wind.ReceivedTimestamp);
}
