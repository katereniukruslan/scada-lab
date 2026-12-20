namespace ScadaLab.Simulator.Weather;

/// <summary>
/// A wind speed set by hand through the service port (ADR-0032), held until it is released: a lab knob that plays
/// the weather (a storm above cut-out, a calm below cut-in). The tick loop reads it, the service port sets it.
/// </summary>
/// <remarks>
/// Design: a single owner of shared state, as <see cref="Faults.FaultSwitches"/>: the tick loop and an HTTP request
/// touch it from two threads, so it goes through one lock, and the commands report whether they changed anything.
/// </remarks>
internal sealed class WindOverride
{
    /// <summary>The highest speed accepted, m/s: a sanity bound for typing mistakes, not a physical limit.</summary>
    public const double MaxMs = 60;

    private readonly Lock _lock = new();
    private double? _heldMs;

    /// <summary>The wind speed held by hand, m/s; null while the wind model runs.</summary>
    public double? HeldMs
    {
        get { lock (_lock) { return _heldMs; } }
    }

    /// <summary>Whether a value can be held: a finite number from 0 to <see cref="MaxMs"/>.</summary>
    public static bool IsValid(double ms) => double.IsFinite(ms) && ms is >= 0 and <= MaxMs;

    /// <summary>Holds the wind at <paramref name="ms"/>. Precondition: <see cref="IsValid"/>. Returns false when it held that value already.</summary>
    public bool Hold(double ms)
    {
        if (!IsValid(ms))
        {
            throw new ArgumentOutOfRangeException(nameof(ms), ms, $"Wind speed must be from 0 to {MaxMs} m/s.");
        }

        lock (_lock)
        {
            if (_heldMs == ms)
            {
                return false;
            }

            _heldMs = ms;
            return true;
        }
    }

    /// <summary>Gives the wind back to the model. Returns false when the model had it already.</summary>
    public bool Release()
    {
        lock (_lock)
        {
            if (_heldMs is null)
            {
                return false;
            }

            _heldMs = null;
            return true;
        }
    }
}
