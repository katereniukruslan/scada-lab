namespace ScadaLab.Simulator.Weather;

/// <summary>
/// Hub-height wind speed as an Ornstein–Uhlenbeck process: a random signal that keeps drifting back to its mean.
/// </summary>
/// <remarks>
/// Exact update over a step dt (Ornstein–Uhlenbeck process, "Formal solution"; see docs/research/wind-turbine/sources.md):
/// next = mean + (current − mean)·e^(−dt/τ) + stdDev·√(1 − e^(−2dt/τ))·Z, where Z is a standard normal number
/// and τ is the correlation time. Being exact, it gives the same statistics for any step size.
/// Simplifications: not fitted to measured wind, no daily or weather pattern, negative values are clipped to 0
/// (concept, "Model simplifications").
/// Design: command–query separation. <see cref="Advance"/> changes the state and returns nothing;
/// <see cref="CurrentMs"/> reads it and changes nothing. A reader of the calling code always knows which line changes the wind.
/// Randomness comes from outside (<see cref="Random"/>), so a seed makes a run repeatable in tests and demos.
/// </remarks>
internal sealed class WindModel(WindOptions options, Random random)
{
    /// <summary>Query: the current wind speed, m/s.</summary>
    public double CurrentMs { get; private set; } = options.InitialMs ?? options.MeanMs;

    /// <summary>Command: moves the wind one step forward in time.</summary>
    public void Advance(TimeSpan step)
    {
        // Precondition: the caller must pass a positive step; breaking it is a bug, so fail loudly.
        if (step <= TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(step), step, "The time step must be positive.");
        }

        var decay = Math.Exp(-step / options.CorrelationTime);
        var next = options.MeanMs
            + (CurrentMs - options.MeanMs) * decay
            + options.StdDevMs * Math.Sqrt(1 - decay * decay) * NextStandardNormal();

        // Invariant: wind speed is never negative. The process itself can go below zero, so clip it.
        CurrentMs = Math.Max(0, next);
    }

    /// <summary>
    /// Command: sets the wind speed, m/s (the service port holds it by hand). The next <see cref="Advance"/> starts
    /// from here, so a released wind drifts back to its mean instead of jumping. Precondition: a finite value, 0 or more.
    /// </summary>
    public void Set(double ms)
    {
        if (!double.IsFinite(ms) || ms < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(ms), ms, "Wind speed must be a finite value, 0 or more.");
        }

        CurrentMs = ms;
    }

    // Box–Muller transform: two uniform numbers → one standard normal number. 1 − u keeps the logarithm away from 0.
    private double NextStandardNormal() =>
        Math.Sqrt(-2 * Math.Log(1 - random.NextDouble())) * Math.Cos(2 * Math.PI * random.NextDouble());
}
