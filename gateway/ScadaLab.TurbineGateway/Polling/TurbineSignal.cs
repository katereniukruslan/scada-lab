namespace ScadaLab.TurbineGateway.Polling;

/// <summary>One signal every turbine publishes.</summary>
/// <param name="Name">Its browse name under the turbine's folder, and the second part of the SCADA's tag name.</param>
/// <param name="ValueOf">Takes the signal out of a reading; <c>null</c> when the controller refused to give it.</param>
/// <param name="IsCounter">Whether it is a UInt16 counter and not a Double measurement.</param>
/// <remarks>
/// Design: a table instead of a branch per signal — the address space and the poller walk <see cref="All"/>, so a new
/// signal is a field of <see cref="TurbineReading.Values"/>, a register in the adapter and a line here.
/// </remarks>
internal sealed record TurbineSignal(string Name, Func<TurbineReading.Values, double?> ValueOf, bool IsCounter = false)
{
    /// <summary>Active power, kW.</summary>
    public static readonly TurbineSignal ActivePower = new("ActivePower", values => values.ActivePowerKw);

    /// <summary>Wind speed, m/s.</summary>
    public static readonly TurbineSignal WindSpeed = new("WindSpeed", values => values.WindSpeedMs);

    /// <summary>
    /// The controller's life counter, passed on as it is: whether the turbine is frozen is decided by the reader
    /// (ADR-0034). The gateway has no status code for it.
    /// </summary>
    public static readonly TurbineSignal Heartbeat = new("Heartbeat", values => values.Heartbeat, IsCounter: true);

    public static readonly IReadOnlyList<TurbineSignal> All = [ActivePower, WindSpeed, Heartbeat];
}
