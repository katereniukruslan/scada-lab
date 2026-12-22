using Microsoft.Extensions.Options;
using Opc.Ua;
using ScadaLab.TurbineGateway.Modbus;
using ScadaLab.TurbineGateway.OpcUa;
// The Web SDK imports Microsoft.AspNetCore.Http implicitly, which has its own StatusCodes (HTTP).
using StatusCodes = Opc.Ua.StatusCodes;

namespace ScadaLab.TurbineGateway.Polling;

/// <summary>Polls every turbine controller on its own loop and publishes each reading to the OPC UA address space.</summary>
/// <remarks>
/// Design: one independent loop per turbine — a turbine that times out delays only itself, never its neighbours.
/// </remarks>
internal sealed class TurbinePoller(
    IOptions<GatewayOptions> options,
    TurbineVariables variables,
    TimeProvider time,
    ILogger<TurbinePoller> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(options.Value.Turbines.Select(turbine => PollAsync(turbine, stoppingToken)));

    /// <summary>Translates one reading into the OPC UA value, status and source timestamp of the variable.</summary>
    /// <remarks>Design: a pure function — the protocol mapping is tested without a server or a socket.</remarks>
    internal static (double? Value, StatusCode Status, DateTime SourceTimestamp) ToDataValue(TurbineReading reading) =>
        reading switch
        {
            // SourceTimestamp = the gateway's poll time: Modbus carries no time, the gateway is the first to stamp
            // the value (proposal in docs/research/opc-ua/notes.md, [UA Part 4 7.11]).
            TurbineReading.Value v => (v.ActivePowerKw, StatusCodes.Good, v.At.UtcDateTime),
            // Bad severity carries a null value [UA Part 4 7.11]. The last value is kept by the SCADA, not here
            // (ADR-0034 deviations, ADR-0002). Bad_NoCommunication [UA Part 8 7.3].
            TurbineReading.NoAnswer n => (null, StatusCodes.BadNoCommunication, n.At.UtcDateTime),
            // The controller answered but refused: a device problem, not a link problem [UA Part 8 7.3].
            TurbineReading.DeviceError d => (null, StatusCodes.BadDeviceFailure, d.At.UtcDateTime),
            _ => throw new ArgumentOutOfRangeException(nameof(reading), reading, "Unknown reading."),
        };

    private async Task PollAsync(GatewayOptions.TurbineOptions turbine, CancellationToken stoppingToken)
    {
        using var reader = new TurbineModbusReader(turbine, options.Value, time);
        using var timer = new PeriodicTimer(options.Value.PollPeriod, time);
        TurbineReading? previous = null;
        do
        {
            try
            {
                var reading = await reader.ReadActivePowerAsync(stoppingToken);
                Publish(turbine.Id, reading);
                LogTransition(turbine.Id, previous, reading);
                previous = reading;
            }
            catch (Exception e) when (e is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                // A recovery point: a bug in one poll must not end this turbine's loop silently,
                // and the other turbines run on their own loops anyway. Logged on every poll: it is a bug to fix.
                logger.LogError(e, "{Turbine}: poll failed", turbine.Id);
                previous = null;
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private void Publish(string turbineId, TurbineReading reading)
    {
        if (!variables.TryGetActivePower(turbineId, out var activePower))
        {
            return; // The address space is not built yet; the next poll publishes.
        }

        var (value, status, sourceTimestamp) = ToDataValue(reading);
        activePower.Write(value, status, sourceTimestamp);
    }

    // Log only when a turbine changes between answering and not answering, not on every poll.
    private void LogTransition(string turbineId, TurbineReading? previous, TurbineReading reading)
    {
        if (previous?.GetType() == reading.GetType())
        {
            return;
        }

        switch (reading)
        {
            case TurbineReading.Value:
                logger.LogInformation("{Turbine}: answering", turbineId);
                break;
            case TurbineReading.NoAnswer n:
                logger.LogWarning("{Turbine}: no answer ({Reason})", turbineId, n.Reason);
                break;
            case TurbineReading.DeviceError d:
                logger.LogWarning("{Turbine}: Modbus exception {Code}", turbineId, d.ExceptionCode);
                break;
        }
    }
}
