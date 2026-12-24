namespace ScadaLab.Simulator.Turbine;

/// <summary>What the turbine controller knows after one tick. The model knows nothing about Modbus.</summary>
/// <remarks>
/// Design: state + transition function. The state is an immutable record and the next state is computed by a pure
/// function, so every tick can be tested with plain inputs, without a timer, threads or a network.
/// </remarks>
internal sealed record TurbineState(double WindSpeedMs, double ActivePowerKw, ushort Heartbeat)
{
    /// <summary>The state right after start: heartbeat 0, power from the current wind.</summary>
    public static TurbineState Start(double windSpeedMs, PowerCurve powerCurve) =>
        new(windSpeedMs, powerCurve.ActivePowerKw(windSpeedMs), Heartbeat: 0);

    /// <summary>The state one tick later. Pure: returns a new state and leaves this one unchanged.</summary>
    /// <param name="windSpeedMs">The wind now, m/s.</param>
    /// <param name="powerCurve">The power curve of the turbine's type.</param>
    /// <param name="powerShare">The part of the curve's power the turbine makes; not 1 only with a fault.</param>
    public TurbineState Next(double windSpeedMs, PowerCurve powerCurve, double powerShare = 1) =>
        // Extreme case: the heartbeat is one uint16 register, so 65535 + 1 wraps to 0 on purpose (docs/modbus-map.md).
        // `unchecked` states that the overflow is intended; a reader of the register must treat 65535 → 0 as a change (ADR-0002).
        new(windSpeedMs, powerShare * powerCurve.ActivePowerKw(windSpeedMs), unchecked((ushort)(Heartbeat + 1)));
}

/// <summary>Where the turbine hands its state over: the Modbus device today, other protocols later.</summary>
/// <remarks>
/// Design: the publisher does not know its subscribers. The model depends on this interface, not on Modbus,
/// so adding IEC 104 in stage 3 adds a second sink and leaves the model unchanged (architecture rule 1, device side).
/// </remarks>
internal interface ITurbineStateSink
{
    void Publish(TurbineState state);
}
