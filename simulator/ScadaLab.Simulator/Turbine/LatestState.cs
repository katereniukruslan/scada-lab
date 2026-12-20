namespace ScadaLab.Simulator.Turbine;

/// <summary>The last state the turbine published and when, for the service port (ADR-0032).</summary>
/// <remarks>
/// Design: one more subscriber of the same publication. The tick loop does not know this class exists; it publishes
/// to every <see cref="ITurbineStateSink"/>, the Modbus device and this one alike.
/// The snapshot is one immutable object swapped as a whole, so a reader on another thread never sees a state from
/// one tick with the time of another.
/// </remarks>
internal sealed class LatestState(TimeProvider timeProvider) : ITurbineStateSink
{
    private volatile Snapshot? _snapshot;

    /// <summary>The last published state; null before the first tick has been published.</summary>
    public Snapshot? Current => _snapshot;

    public void Publish(TurbineState state) => _snapshot = new Snapshot(state, timeProvider.GetUtcNow());

    internal sealed record Snapshot(TurbineState State, DateTimeOffset PublishedAt);
}
