namespace ScadaLab.Operations.Alarms;

/// <summary>Delays and priorities. The numbers are our assumptions (ADR-0043, <c>docs/research/hmi-alarms/</c>).</summary>
internal sealed class AlarmOptions
{
    public const string SectionName = "Operations:Alarms";

    /// <summary>The SQLite file of the log, relative to the content root. A local disk, as for the history (ADR-0042).</summary>
    public string File { get; set; } = "data/alarms.db";

    /// <summary>How long a line of the log is kept.</summary>
    public TimeSpan Retention { get; set; } = TimeSpan.FromDays(90);

    /// <summary>
    /// How long the power must be above rated. 15 s is the usual starting point for flow and pressure [SIEMENS-AM table 2];
    /// no source for electrical power.
    /// </summary>
    public TimeSpan AboveRatedDelay { get; set; } = TimeSpan.FromSeconds(15);

    /// <summary>How long a cause must be gone before its alarm ends.</summary>
    public TimeSpan OffDelay { get; set; } = TimeSpan.FromSeconds(15);

    public AlarmPriority AboveRated { get; set; } = AlarmPriority.Low;

    public AlarmPriority AboveMaximum { get; set; } = AlarmPriority.High;

    public AlarmPriority NoData { get; set; } = AlarmPriority.Medium;

    public AlarmPriority SourceSilent { get; set; } = AlarmPriority.High;

    public bool IsValid =>
        !string.IsNullOrWhiteSpace(File) && Retention > TimeSpan.Zero && AboveRatedDelay >= TimeSpan.Zero && OffDelay >= TimeSpan.Zero;

    /// <summary>Levels as in the <c>OverPower</c> tag: 1 above rated, 2 above the maximum, which does not wait.</summary>
    public AlarmDefinition OverPowerOf(string turbine) =>
        new($"{turbine}.OverPower", turbine, new AlarmLevel(AlarmCondition.AboveRated, AboveRated, AboveRatedDelay, OffDelay),
            new AlarmLevel(AlarmCondition.AboveMaximum, AboveMaximum, TimeSpan.Zero, OffDelay));

    /// <summary>No delay of its own: the quality has already waited (ADR-0002, D1 and D6).</summary>
    public AlarmDefinition NoDataOf(string turbine) => new($"{turbine}.NoData", turbine, new AlarmLevel(AlarmCondition.NoData, NoData, TimeSpan.Zero, OffDelay));

    public AlarmDefinition SilenceOf(string source) => new($"{source}.Silent", source, new AlarmLevel(AlarmCondition.SourceSilent, SourceSilent, TimeSpan.Zero, OffDelay));
}
