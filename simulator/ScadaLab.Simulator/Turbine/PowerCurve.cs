namespace ScadaLab.Simulator.Turbine;

/// <summary>
/// Power curve of one turbine type: active power as a function of hub-height wind speed.
/// </summary>
/// <remarks>
/// Three regions (ADR-0030): below cut-in — no power; cut-in to cut-out — the type's rated power times the fraction
/// from the power table (the shipped table: IEA 3.4 MW reference turbine, scaled by rated power); from cut-out —
/// protective stop. Restart hysteresis after a cut-out needs state and belongs to the operating mode logic, not here.
/// Simplifications: one reference shape for every type, so every type reaches rated power at the same wind speed
/// (concept, "Simplifications").
/// Design: a pure function of the wind speed. The type's numbers and the table are fixed at construction and checked
/// against each other there, so a curve that would ask the table outside its rows cannot be built.
/// </remarks>
internal sealed class PowerCurve
{
    private readonly PowerTable _table;

    /// <summary>Builds the curve of one type.</summary>
    /// <remarks>
    /// Preconditions: rated power above 0; 0 ≤ cut-in &lt; cut-out; the table covers cut-in…cut-out
    /// (the curve asks the table only between them).
    /// </remarks>
    /// <exception cref="ArgumentException">A precondition does not hold.</exception>
    public PowerCurve(double ratedPowerKw, double cutInMs, double cutOutMs, PowerTable table)
    {
        ArgumentNullException.ThrowIfNull(table);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(ratedPowerKw);
        ArgumentOutOfRangeException.ThrowIfNegative(cutInMs);
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(cutOutMs, cutInMs);
        if (cutInMs < table.MinWindMs || cutOutMs > table.MaxWindMs)
        {
            throw new ArgumentException(
                $"The table covers {table.MinWindMs}…{table.MaxWindMs} m/s, the type needs {cutInMs}…{cutOutMs} m/s.", nameof(table));
        }

        RatedPowerKw = ratedPowerKw;
        CutInMs = cutInMs;
        CutOutMs = cutOutMs;
        _table = table;
    }

    public double RatedPowerKw { get; }

    public double CutInMs { get; }

    public double CutOutMs { get; }

    /// <summary>The curve of a configured type with its loaded table.</summary>
    public static PowerCurve For(TurbineType type, PowerTable table) =>
        new(type.RatedPowerKw, type.CutInMs, type.CutOutMs, table);

    public double ActivePowerKw(double windSpeedMs)
    {
        // Precondition (contract): a wind speed that is negative or not a number is a bug in the wind model:
        // fail loudly instead of returning 0 kW, which would look like a real calm (architecture rule 2).
        if (double.IsNaN(windSpeedMs) || windSpeedMs < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(windSpeedMs), windSpeedMs, "Wind speed must be a non-negative number.");
        }

        if (windSpeedMs < CutInMs || windSpeedMs >= CutOutMs)
        {
            return 0;
        }

        // Scaling by rated power: the shape of the reference turbine, the rating of this type (ADR-0030).
        return RatedPowerKw * _table.FractionOfRated(windSpeedMs);
    }
}
