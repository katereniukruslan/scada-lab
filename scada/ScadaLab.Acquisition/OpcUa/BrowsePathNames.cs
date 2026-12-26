namespace ScadaLab.Acquisition.OpcUa;

/// <summary>The configured form of a browse path: browse names separated by <c>/</c>.</summary>
internal static class BrowsePathNames
{
    /// <summary>
    /// Splits <c>Turbines/WTG01/ActivePower</c> into its names, or returns <c>null</c> when the path is empty
    /// or has an empty name (<c>Turbines//ActivePower</c>, a leading or trailing <c>/</c>).
    /// </summary>
    public static string[]? Split(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return null;
        }

        var names = path.Split('/');
        return names.Any(string.IsNullOrWhiteSpace) ? null : names;
    }

    /// <summary>
    /// The folder a variable is in: <c>Turbines/WTG01</c> for <c>Turbines/WTG01/ActivePower</c>, or <c>null</c> for a
    /// variable directly in the Objects folder.
    /// </summary>
    public static string? Folder(string path) => path.LastIndexOf('/') is > 0 and var end ? path[..end] : null;
}
