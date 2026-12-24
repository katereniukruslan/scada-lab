namespace ScadaLab.StationLayout;

/// <summary>Where the layout and the devices the SCADA reads disagree. Neither stops the server: both lists are configured by hand.</summary>
/// <param name="WithoutTags">Turbines of the layout no tag belongs to: shown without data.</param>
/// <param name="NotInLayout">Devices with tags the layout does not know: they are missing on the diagram.</param>
public sealed record LayoutGaps(IReadOnlyList<string> WithoutTags, IReadOnlyList<string> NotInLayout)
{
    /// <summary>Compares the layout with the device names of the tags.</summary>
    public static LayoutGaps Between(StationLayoutResponse layout, IReadOnlyCollection<string> devices)
    {
        ArgumentNullException.ThrowIfNull(layout);
        ArgumentNullException.ThrowIfNull(devices);

        var turbines = layout.Feeders.SelectMany(f => f.WindTurbines).Select(t => t.Id).ToList();
        return new(
            turbines.Except(devices, StringComparer.Ordinal).ToArray(),
            devices.Except(turbines, StringComparer.Ordinal).ToArray());
    }
}
