namespace ScadaLab.Acquisition;

/// <summary>The names of the devices the configured tags belong to, known before the first poll.</summary>
/// <param name="Names">In the order of the configuration, each once.</param>
public sealed record AcquiredDevices(IReadOnlyList<string> Names)
{
    internal static AcquiredDevices From(IEnumerable<string> tagNames) =>
        new(tagNames.Select(Topics.DeviceOf).OfType<string>().Distinct(StringComparer.Ordinal).ToArray());
}
