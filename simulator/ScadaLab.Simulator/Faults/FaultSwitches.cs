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
    private double? _powerPercent;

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

    /// <summary>
    /// What the turbine makes, % of the power the wind gives; null while it makes just that. Below 100 it stands for any cause
    /// the model does not have: ice on the blades, a wrong pitch angle, a limit set by hand. Above 100 for a gust or a
    /// controller that lets the turbine exceed its rated power.
    /// </summary>
    public double? PowerPercent
    {
        get { lock (_lock) { return _powerPercent; } }
    }

    /// <summary>Enough to pass the maximum of every turbine type of the SCADA, 110 % of rated. Our choice.</summary>
    public const double MaxPowerPercent = 130;

    public const string PowerRange = "Power must be from 0 to 130 %, but not 100: that is full power.";

    /// <summary>Whether the power can be changed to this: 0 to <see cref="MaxPowerPercent"/>. 100 is no change, that is <see cref="RestorePower"/>.</summary>
    public static bool IsValidPower(double percent) => percent is >= 0 and <= MaxPowerPercent and not 100;

    /// <summary>Changes the power. Precondition: <see cref="IsValidPower"/>. Returns false when it was changed to that already.</summary>
    public bool ChangePower(double percent)
    {
        if (!IsValidPower(percent))
        {
            throw new ArgumentOutOfRangeException(nameof(percent), percent, PowerRange);
        }

        return SetPower(percent);
    }

    /// <summary>Gives the turbine its full power back. Returns false when it had it already.</summary>
    public bool RestorePower() => SetPower(null);

    private bool SetPower(double? percent)
    {
        lock (_lock)
        {
            var changed = _powerPercent != percent;
            _powerPercent = percent;
            return changed;
        }
    }
}
