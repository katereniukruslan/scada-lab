using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

/// <summary>Turbines as appsettings.json ships them (ADR-0030), built the way the composition root builds them.</summary>
internal static class TestTurbines
{
    public static PowerTable IeaTable() => PowerTable.Parse(File.ReadAllText(PowerTable.PathOf("iea-3.4-130-rwt")));

    /// <summary>The shipped types differ only in rated power: cut-in 3 m/s, cut-out 25 m/s, the IEA table.</summary>
    public static PowerCurve Curve(double ratedPowerKw) => new(ratedPowerKw, cutInMs: 3, cutOutMs: 25, IeaTable());
}
