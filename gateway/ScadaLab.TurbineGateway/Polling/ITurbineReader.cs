namespace ScadaLab.TurbineGateway.Polling;

/// <summary>
/// The port between polling and a turbine protocol: one turbine controller that can be read.
/// Modbus TCP (<c>Modbus/TurbineModbusReader</c>) implements it.
/// </summary>
/// <remarks>
/// Design: ports and adapters with dependency inversion. The poller and the address space know turbines only through
/// this interface, so another protocol is a new folder, its settings and a registration line in Program.cs.
/// The port is polled: a protocol that reports by itself needs another port (docs/open-questions.md).
/// </remarks>
internal interface ITurbineReader : IDisposable
{
    string TurbineId { get; }

    /// <summary>
    /// Reads the active power, kW. A lost link and an error answer are readings, not exceptions; an exception is a bug
    /// in the adapter. Only the caller's cancellation goes up.
    /// </summary>
    Task<TurbineReading> ReadActivePowerAsync(CancellationToken cancellationToken);
}
