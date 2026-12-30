using ScadaLab.Acquisition;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.OverPower;

/// <summary>Whether a turbine gives more power than it is built for (ADR-0040).</summary>
/// <remarks>Design: functional core. A value in, a calculated tag out. No delay: a short gust shows too.</remarks>
internal static class OverPowerRules
{
    /// <summary>0 up to the rated power, 1 above it (warning), 2 above the maximum of the turbine type (critical).</summary>
    public const string Level = "OverPower";

    /// <param name="turbine">The turbine with its rated and maximum power.</param>
    /// <param name="power">Its active power, kW.</param>
    public static TagValue Assess(TurbinePowerCurve turbine, TagValue power)
    {
        double? level = power.Value switch
        {
            null => null,
            double kw when kw > turbine.MaxPowerKw => 2,
            double kw when kw > turbine.RatedPowerKw => 1,
            _ => 0,
        };

        return new($"{turbine.Id}.{Level}", level, "", power.Source, power.Quality, power.Reason, power.SourceTimestamp, power.ReceivedTimestamp);
    }
}
