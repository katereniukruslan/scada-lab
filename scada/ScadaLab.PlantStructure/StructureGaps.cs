namespace ScadaLab.PlantStructure;

/// <summary>Where the structure and the devices the SCADA reads disagree. Neither stops the server: both lists are configured by hand.</summary>
/// <param name="WithoutTags">Turbines of the structure no tag belongs to: shown without data.</param>
/// <param name="NotInStructure">Devices with tags the structure does not know: they are missing on the diagram.</param>
public sealed record StructureGaps(IReadOnlyList<string> WithoutTags, IReadOnlyList<string> NotInStructure)
{
    /// <summary>Compares the structure with the device names of the tags.</summary>
    public static StructureGaps Between(PlantStructureResponse structure, IReadOnlyCollection<string> devices)
    {
        ArgumentNullException.ThrowIfNull(structure);
        ArgumentNullException.ThrowIfNull(devices);

        var turbines = structure.Feeders.SelectMany(f => f.WindTurbines).Select(t => t.Id).ToList();
        return new(
            turbines.Except(devices, StringComparer.Ordinal).ToArray(),
            devices.Except(turbines, StringComparer.Ordinal).ToArray());
    }
}
