namespace ScadaLab.Simulator.Turbine;

/// <summary>
/// One turbine type from configuration, an entry of <c>Simulator:Turbine:Types</c> in appsettings.json.
/// A type is data, not a class: a new type is a configuration change (ADR-0030, architecture rule 4).
/// </summary>
internal sealed class TurbineType
{
    /// <summary>The maximum continuous active power of this type, kW.</summary>
    public double RatedPowerKw { get; set; }

    /// <summary>Wind speed from which the turbine produces power, m/s.</summary>
    public double CutInMs { get; set; }

    /// <summary>Wind speed from which the turbine stops to protect itself, m/s.</summary>
    public double CutOutMs { get; set; }

    /// <summary>
    /// After a stop at cut-out, the turbine restarts only below this wind speed, m/s (V136-4.2: 23 m/s, ADR-0030).
    /// Read by the operating mode logic, a later step; validated already, so a wrong value fails at start today.
    /// </summary>
    public double ReCutInMs { get; set; }

    /// <summary>Name of the power table, a CSV file in <c>Turbine/PowerTables/</c> without the extension.</summary>
    public string PowerTable { get; set; } = "";

    public bool IsValid() =>
        RatedPowerKw > 0
        && CutInMs >= 0
        && CutInMs < ReCutInMs
        && ReCutInMs < CutOutMs
        && IsSafeFileName(PowerTable);

    // The name becomes part of a file path: letters, digits, dots and dashes only, so it cannot leave the folder.
    private static bool IsSafeFileName(string name) =>
        name.Length > 0 && !name.StartsWith('.') && name.All(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-' or '_');
}
