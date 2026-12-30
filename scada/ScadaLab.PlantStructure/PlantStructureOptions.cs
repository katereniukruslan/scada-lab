namespace ScadaLab.PlantStructure;

/// <summary>The <c>PlantStructure</c> section: what the plant consists of, as the SCADA is told, not as it measures.</summary>
/// <remarks>The structure and the names follow the CIM of IEC 61970; the mapping is in ADR-0039.</remarks>
internal sealed class PlantStructureOptions
{
    public const string SectionName = "PlantStructure";

    public string Name { get; set; } = "";

    public SubstationOptions Substation { get; set; } = new();

    public List<WindTurbineTypeOptions> WindTurbineTypes { get; set; } = [];

    public List<FeederOptions> Feeders { get; set; } = [];
}

internal sealed class SubstationOptions
{
    public string Id { get; set; } = "";

    public List<VoltageLevelOptions> VoltageLevels { get; set; } = [];

    public List<PowerTransformerOptions> PowerTransformers { get; set; } = [];
}

internal sealed class VoltageLevelOptions
{
    public string Id { get; set; } = "";

    public double NominalVoltageKv { get; set; }

    public List<BusbarSectionOptions> BusbarSections { get; set; } = [];
}

internal sealed class BusbarSectionOptions
{
    public string Id { get; set; } = "";
}

internal sealed class PowerTransformerOptions
{
    public string Id { get; set; } = "";

    /// <summary>One per winding, the highest voltage first.</summary>
    public List<PowerTransformerEndOptions> Ends { get; set; } = [];
}

internal sealed class PowerTransformerEndOptions
{
    /// <summary>The id of the voltage level this winding is connected to.</summary>
    public string VoltageLevel { get; set; } = "";
}

internal sealed class FeederOptions
{
    public string Id { get; set; } = "";

    /// <summary>The id of the busbar section the cable starts at.</summary>
    public string BusbarSection { get; set; } = "";

    /// <summary>In the order of the cable, starting at the busbar.</summary>
    public List<WindTurbineOptions> WindTurbines { get; set; } = [];
}

internal sealed class WindTurbineOptions
{
    /// <summary>The device name in the tags: <c>WTG01</c> in <c>WTG01.ActivePower</c>.</summary>
    public string Id { get; set; } = "";

    /// <summary>The id of its turbine type.</summary>
    public string Type { get; set; } = "";
}

/// <summary>What all turbines of one type have in common, from the manufacturer: not a limit the operator chooses.</summary>
internal sealed class WindTurbineTypeOptions
{
    /// <summary>A name, not equipment: it may have a dot (<c>3.6MW</c>).</summary>
    public string Id { get; set; } = "";

    public double RatedPowerKw { get; set; }

    /// <summary>The most the turbine may give for a short time, above its rated power, kW (ADR-0040).</summary>
    public double MaxPowerKw { get; set; }

    /// <summary>Below this wind speed the turbine gives no power, m/s.</summary>
    public double CutInWindSpeedMs { get; set; }

    /// <summary>From this wind speed the turbine stops to protect itself, m/s.</summary>
    public double CutOutWindSpeedMs { get; set; }

    /// <summary>From cut-in to cut-out, by increasing wind speed; straight lines between the points.</summary>
    public List<PowerCurvePointOptions> PowerCurve { get; set; } = [];
}

internal sealed class PowerCurvePointOptions
{
    public double WindSpeedMs { get; set; }

    public double PowerKw { get; set; }
}
