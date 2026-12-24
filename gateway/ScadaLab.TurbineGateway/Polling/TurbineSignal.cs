namespace ScadaLab.TurbineGateway.Polling;

/// <summary>One signal every turbine publishes.</summary>
/// <param name="Name">Its browse name under the turbine's folder, and the second part of the SCADA's tag name.</param>
/// <param name="ValueOf">Takes the signal out of a reading.</param>
/// <remarks>
/// Design: a table instead of a branch per signal — the address space and the poller walk <see cref="All"/>, so a new
/// signal is a field of <see cref="TurbineReading.Values"/>, a register in the adapter and a line here.
/// </remarks>
internal sealed record TurbineSignal(string Name, Func<TurbineReading.Values, double> ValueOf)
{
    /// <summary>Active power, kW.</summary>
    public static readonly TurbineSignal ActivePower = new("ActivePower", values => values.ActivePowerKw);

    /// <summary>Wind speed, m/s.</summary>
    public static readonly TurbineSignal WindSpeed = new("WindSpeed", values => values.WindSpeedMs);

    public static readonly IReadOnlyList<TurbineSignal> All = [ActivePower, WindSpeed];
}
