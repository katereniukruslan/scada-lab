namespace ScadaLab.Acquisition.Quality;

/// <summary>Thresholds of the quality rules (ADR-0002); configuration, not code (architecture rule 4).</summary>
internal sealed record QualityOptions
{
    /// <summary>How long after the last successful read a value turns Bad (D1).</summary>
    public TimeSpan CommLossAfter { get; init; } = TimeSpan.FromSeconds(3);

    /// <summary>How many polls in a row with an unchanged heartbeat make the device stale (D6).</summary>
    public int HeartbeatStaleAfterRepeats { get; init; } = 3;
}
