namespace ScadaLab.Acquisition;

/// <summary>
/// What a client can ask for (ADR-0038, step 3): the tags of one device, by its name, or <see cref="All"/>.
/// </summary>
/// <remarks>Named after the data, never after a screen: the server does not know the screens.</remarks>
internal static class Topics
{
    /// <summary>All tags. No device may have this name (<c>AcquisitionOptionsValidator</c>).</summary>
    public const string All = "all";

    /// <summary>The device of a tag, the part of its name before the first dot; null when there is none.</summary>
    public static string? DeviceOf(string tagName)
    {
        ArgumentNullException.ThrowIfNull(tagName);

        var dot = tagName.IndexOf('.', StringComparison.Ordinal);
        return dot > 0 ? tagName[..dot] : null;
    }
}
