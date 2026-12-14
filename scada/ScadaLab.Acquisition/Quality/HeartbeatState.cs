namespace ScadaLab.Acquisition.Quality;

/// <summary>
/// Tracks one device's heartbeat between polls: the last reading and how many successful polls in a row repeated it.
/// </summary>
/// <remarks>
/// Design: state + transition function, immutable. Only equality is compared, never "greater than":
/// 65535 → 0 (wraparound) and 4567 → 0 (restart) are changes like any other (ADR-0002).
/// </remarks>
internal sealed record HeartbeatState(ushort? Last, int Repeats)
{
    /// <summary>Before the first successful read of the heartbeat.</summary>
    public static HeartbeatState Initial { get; } = new(null, 0);

    /// <summary>The state after one more successful read. Failed reads do not call this: the link rule covers them.</summary>
    public HeartbeatState Next(ushort reading) =>
        Last == reading ? this with { Repeats = Repeats + 1 } : new HeartbeatState(reading, 0);

    /// <summary>Whether the heartbeat has stopped, per D6: e.g. with threshold 3, two repeats are jitter, three are a hang.</summary>
    public bool IsStale(QualityOptions options) => Repeats >= options.HeartbeatStaleAfterRepeats;
}
