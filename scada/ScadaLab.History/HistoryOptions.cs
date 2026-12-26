namespace ScadaLab.History;

/// <summary>The <c>History</c> section of the settings.</summary>
internal sealed class HistoryOptions
{
    public const string SectionName = "History";

    /// <summary>The SQLite file, relative to the content root. A local disk: WAL does not work over a network (ADR-0042).</summary>
    public string File { get; set; } = "data/history.db";

    /// <summary>How long a change is kept. Two days: the report of yesterday needs all of yesterday (ADR-0042).</summary>
    public TimeSpan Retention { get; set; } = TimeSpan.FromHours(48);
}
