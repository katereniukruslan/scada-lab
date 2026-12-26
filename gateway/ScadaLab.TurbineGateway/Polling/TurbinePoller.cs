using Microsoft.Extensions.Options;
using Opc.Ua;
using ScadaLab.TurbineGateway.OpcUa;
// The Web SDK imports Microsoft.AspNetCore.Http implicitly, which has its own StatusCodes (HTTP).
using StatusCodes = Opc.Ua.StatusCodes;

namespace ScadaLab.TurbineGateway.Polling;

/// <summary>Polls every turbine controller on its own loop and publishes each reading to the OPC UA address space.</summary>
/// <remarks>
/// Knows turbines only through the <see cref="ITurbineReader"/> port, never their protocol.
/// Design: one independent loop per turbine — a turbine that times out delays only itself, never its neighbours.
/// </remarks>
internal sealed class TurbinePoller(
    IEnumerable<ITurbineReader> turbines,
    IOptions<GatewayOptions> options,
    TurbineVariables variables,
    TimeProvider time,
    ILogger<TurbinePoller> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(turbines.Select(turbine => PollAsync(turbine, stoppingToken)));

    /// <summary>Translates one reading into the OPC UA value, status and source timestamp of one signal.</summary>
    /// <remarks>Design: a pure function — the protocol mapping is tested without a server or a socket.</remarks>
    internal static (double? Value, StatusCode Status, DateTime SourceTimestamp) ToDataValue(
        TurbineReading reading, TurbineSignal signal) =>
        reading switch
        {
            // SourceTimestamp = the time in the reading. For Modbus it is the gateway's poll time: Modbus carries
            // no time, the gateway is the first to stamp the value (proposal in docs/research/opc-ua/notes.md, [UA Part 4 7.11]).
            TurbineReading.Values v when signal.ValueOf(v) is { } value => (value, StatusCodes.Good, v.At.UtcDateTime),
            // This one signal was refused, the others were not: as DeviceError below, but for the signal alone.
            TurbineReading.Values v => (null, StatusCodes.BadDeviceFailure, v.At.UtcDateTime),
            // Bad severity carries a null value [UA Part 4 7.11]. The last value is kept by the SCADA, not here
            // (ADR-0034, ADR-0002). Bad_NoCommunication [UA Part 8 7.3].
            TurbineReading.NoAnswer n => (null, StatusCodes.BadNoCommunication, n.At.UtcDateTime),
            // The controller answered but refused: a device problem, not a link problem [UA Part 8 7.3].
            TurbineReading.DeviceError d => (null, StatusCodes.BadDeviceFailure, d.At.UtcDateTime),
            // "An internal error occurred as a result of a programming or configuration error" [UA Part 4 7.38] 7.38.2.
            TurbineReading.InternalError i => (null, StatusCodes.BadInternalError, i.At.UtcDateTime),
            _ => throw new ArgumentOutOfRangeException(nameof(reading), reading, "Unknown reading."),
        };

    private async Task PollAsync(ITurbineReader turbine, CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(options.Value.PollPeriod, time);
        TurbineReading? previous = null;
        do
        {
            try
            {
                previous = await PollOnceAsync(turbine, previous, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                // The last resort: even the error could not be published. The loop must still go on; the other
                // turbines run on their own loops anyway. Logged on every poll: it is a bug to fix.
                logger.LogError(e, "{Turbine}: poll failed", turbine.TurbineId);
                previous = null;
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    /// <summary>One poll of one turbine: read, publish, log a change. Returns the reading that was published.</summary>
    /// <param name="turbine">The turbine to read.</param>
    /// <param name="previous">The reading of the poll before, <c>null</c> on the first.</param>
    /// <param name="stoppingToken">The host is stopping: its cancellation goes up and publishes nothing.</param>
    /// <remarks>
    /// Design: a recovery point. The reader already turns lost links and rejections into readings, so an exception
    /// here is a bug. It is published as Bad: otherwise the variable would keep the last value as Good, and no client
    /// could tell (architecture rule 2; the SCADA side is ADR-0002, D7).
    /// </remarks>
    internal async Task<TurbineReading> PollOnceAsync(
        ITurbineReader turbine,
        TurbineReading? previous,
        CancellationToken stoppingToken)
    {
        var turbineId = turbine.TurbineId;
        try
        {
            var reading = await turbine.ReadAsync(stoppingToken);
            Publish(turbineId, reading);
            LogTransition(turbineId, previous, reading);
            return reading;
        }
        catch (Exception e) when (e is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
        {
            // Logged when it starts, not on every poll.
            if (previous is not TurbineReading.InternalError)
            {
                logger.LogError(e, "{Turbine}: internal error while polling", turbineId);
            }

            var failed = new TurbineReading.InternalError(time.GetUtcNow());
            Publish(turbineId, failed);
            return failed;
        }
    }

    private void Publish(string turbineId, TurbineReading reading)
    {
        foreach (var signal in TurbineSignal.All)
        {
            if (!variables.TryGet(turbineId, signal, out var variable))
            {
                return; // The address space is not built yet; the next poll publishes.
            }

            var (value, status, sourceTimestamp) = ToDataValue(reading, signal);
            variable.Write(value, status, sourceTimestamp);
        }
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
            case TurbineReading.Values:
                logger.LogInformation("{Turbine}: answering", turbineId);
                break;
            case TurbineReading.NoAnswer n:
                logger.LogWarning("{Turbine}: no answer ({Reason})", turbineId, n.Reason);
                break;
            case TurbineReading.DeviceError d:
                logger.LogWarning("{Turbine}: device error ({Reason})", turbineId, d.Reason);
                break;
        }
    }
}
