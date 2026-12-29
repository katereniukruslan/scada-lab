namespace ScadaLab.Access;

/// <summary>The <c>Access</c> section of the settings.</summary>
internal sealed class AccessOptions
{
    public const string SectionName = "Access";

    /// <summary>The SQLite file, relative to the content root.</summary>
    public string File { get; set; } = "data/access.db";
}
