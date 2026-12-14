namespace ScadaLab.Simulator.Faults;

/// <summary>
/// Faults injected into the simulated device, section <c>Simulator:Faults</c>. Off by default.
/// Set at start for now; switching faults at runtime from the Lab layer is LAB-05 (stage 1).
/// </summary>
internal sealed class FaultOptions
{
    public const string SectionName = "Simulator:Faults";

    /// <summary>
    /// After this time the controller logic "hangs": the registers stop changing, while the Modbus server
    /// keeps answering — the communication part is alive, the application is not (scenario S-03).
    /// </summary>
    public TimeSpan? FreezeAfter { get; set; }

    public bool IsValid() => FreezeAfter is null || FreezeAfter > TimeSpan.Zero;

    /// <summary>Whether the logic is frozen <paramref name="elapsed"/> after start.</summary>
    public bool IsFrozen(TimeSpan elapsed) => FreezeAfter is TimeSpan after && elapsed >= after;
}
