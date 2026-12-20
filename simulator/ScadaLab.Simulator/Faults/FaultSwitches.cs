namespace ScadaLab.Simulator.Faults;

/// <summary>
/// Controller faults that are switched on and off while the turbine runs (ADR-0032). The tick loop reads them,
/// the service port switches them. <see cref="FaultOptions.FreezeAfter"/> only schedules the first switch.
/// </summary>
/// <remarks>
/// Design: a single owner of shared state. Two threads touch it (the tick loop and an HTTP request), so every read
/// and write goes through one lock, and the methods report whether they changed anything: the caller logs an event
/// only for a real change, and switching a fault on twice stays harmless (an idempotent command).
/// </remarks>
internal sealed class FaultSwitches(TimeProvider timeProvider)
{
    private readonly Lock _lock = new();
    private DateTimeOffset? _frozenSince;

    /// <summary>When the controller logic froze; null while it runs.</summary>
    public DateTimeOffset? FrozenSince
    {
        get { lock (_lock) { return _frozenSince; } }
    }

    /// <summary>Whether the controller logic is frozen: registers keep their values, Modbus still answers (S-03).</summary>
    public bool IsFrozen => FrozenSince is not null;

    /// <summary>Freezes the controller logic. Returns false when it was frozen already.</summary>
    public bool Freeze()
    {
        lock (_lock)
        {
            if (_frozenSince is not null)
            {
                return false;
            }

            _frozenSince = timeProvider.GetUtcNow();
            return true;
        }
    }

    /// <summary>Lets the controller logic run again. Returns false when it was running already.</summary>
    public bool Unfreeze()
    {
        lock (_lock)
        {
            if (_frozenSince is null)
            {
                return false;
            }

            _frozenSince = null;
            return true;
        }
    }
}
