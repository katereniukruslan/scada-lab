namespace ScadaLab.PlantStructure;

/// <summary>What the plant consists of and how it is connected: the response of <c>GET /api/v1/plant-structure</c>.</summary>
/// <param name="Name">The name of the plant.</param>
/// <param name="Substation">The substation that connects the wind farm to the grid.</param>
/// <param name="WindTurbineTypes">The turbine types; every <c>type</c> of a turbine is the id of one of them.</param>
/// <param name="Feeders">The feeders of the wind farm.</param>
/// <remarks>
/// The hierarchy and the names follow the CIM (IEC 61970): substation, voltage level, equipment. A small part of it, in
/// plain JSON, not the CIM exchange format (ADR-0039).
/// Also what the module gives to the rest of the server. One type for both, unlike the tags: a structure has no behaviour
/// and no invariant that the configuration check does not cover.
/// </remarks>
public sealed record PlantStructureResponse(
    string Name,
    SubstationResponse Substation,
    IReadOnlyList<WindTurbineTypeResponse> WindTurbineTypes,
    IReadOnlyList<FeederResponse> Feeders)
{
    internal static PlantStructureResponse From(PlantStructureOptions options) => new(
        options.Name,
        new SubstationResponse(
            options.Substation.Id,
            options.Substation.VoltageLevels.Select(l => new VoltageLevelResponse(
                l.Id, l.NominalVoltageKv, l.BusbarSections.Select(b => new BusbarSectionResponse(b.Id)).ToArray())).ToArray(),
            options.Substation.PowerTransformers.Select(t => new PowerTransformerResponse(
                t.Id, t.Ends.Select(e => new PowerTransformerEndResponse(e.VoltageLevel)).ToArray())).ToArray()),
        options.WindTurbineTypes.Select(t => new WindTurbineTypeResponse(
            t.Id, t.RatedPowerKw, t.MaxPowerKw, t.CutInWindSpeedMs, t.CutOutWindSpeedMs)).ToArray(),
        options.Feeders.Select(f => new FeederResponse(
            f.Id, f.BusbarSection, f.WindTurbines.Select(t => new WindTurbineResponse(t.Id, t.Type)).ToArray())).ToArray());
}

/// <summary>A substation. CIM: <c>Substation</c>.</summary>
/// <param name="Id">Unique among all equipment of the plant, like every id here.</param>
/// <param name="VoltageLevels">Its voltage levels.</param>
/// <param name="PowerTransformers">Its transformers; they connect voltage levels, so they belong to none of them.</param>
public sealed record SubstationResponse(
    string Id, IReadOnlyList<VoltageLevelResponse> VoltageLevels, IReadOnlyList<PowerTransformerResponse> PowerTransformers);

/// <summary>The equipment at one common voltage. CIM: <c>VoltageLevel</c>.</summary>
/// <param name="Id">The id of the level.</param>
/// <param name="NominalVoltageKv">Nominal voltage, kV. CIM: <c>BaseVoltage.nominalVoltage</c>.</param>
/// <param name="BusbarSections">Its busbars; empty when the structure names none.</param>
public sealed record VoltageLevelResponse(string Id, double NominalVoltageKv, IReadOnlyList<BusbarSectionResponse> BusbarSections);

/// <summary>A busbar. CIM: <c>BusbarSection</c>.</summary>
/// <param name="Id">The id of the busbar.</param>
public sealed record BusbarSectionResponse(string Id);

/// <summary>A transformer. CIM: <c>PowerTransformer</c>.</summary>
/// <param name="Id">The id of the transformer.</param>
/// <param name="Ends">One per winding, at least two, the highest voltage first.</param>
public sealed record PowerTransformerResponse(string Id, IReadOnlyList<PowerTransformerEndResponse> Ends);

/// <summary>A winding of a transformer. CIM: <c>PowerTransformerEnd</c>.</summary>
/// <param name="VoltageLevel">The id of the voltage level it is connected to.</param>
public sealed record PowerTransformerEndResponse(string VoltageLevel);

/// <summary>A feeder: turbines connected one after another by one cable to a busbar. CIM: <c>Feeder</c>.</summary>
/// <param name="Id">The id of the feeder.</param>
/// <param name="BusbarSection">The id of the busbar the cable starts at.</param>
/// <param name="WindTurbines">In the order of the cable, starting at the busbar.</param>
public sealed record FeederResponse(string Id, string BusbarSection, IReadOnlyList<WindTurbineResponse> WindTurbines);

/// <summary>A wind turbine. CIM: <c>WindGeneratingUnit</c>.</summary>
/// <param name="Id">The device name in the tags: <c>WTG01</c> in <c>WTG01.ActivePower</c>.</param>
/// <param name="Type">The id of its turbine type.</param>
public sealed record WindTurbineResponse(string Id, string Type);

/// <summary>What all turbines of one type have in common, from the manufacturer. Not alarm limits.</summary>
/// <param name="Id">The name of the type, unique among the types. Unlike the ids of equipment it may have a dot.</param>
/// <param name="RatedPowerKw">Rated active power, kW. Above 0. CIM: <c>GeneratingUnit.nominalP</c>.</param>
/// <param name="MaxPowerKw">The most it may give for a short time, kW. Above the rated power.</param>
/// <param name="CutInWindSpeedMs">Below this wind speed the turbine gives no power, m/s. Above 0.</param>
/// <param name="CutOutWindSpeedMs">From this wind speed the turbine stops to protect itself, m/s. Above the cut-in speed.</param>
public sealed record WindTurbineTypeResponse(
    string Id, double RatedPowerKw, double MaxPowerKw, double CutInWindSpeedMs, double CutOutWindSpeedMs);
