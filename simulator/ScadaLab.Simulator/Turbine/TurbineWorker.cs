using Microsoft.Extensions.Options;
using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.Weather;

namespace ScadaLab.Simulator.Turbine;

/// <summary>
/// The turbine's main loop. Only the effects live here: the timer, handing the state to the sink, the log.
/// The logic of one tick is the pure <see cref="TurbineState.Next"/>.
/// </summary>
/// <remarks>
/// Design: functional core, imperative shell. The decisions are pure functions that are easy to test;
/// this thin shell connects them to time and to the outside world.
/// </remarks>
internal sealed class TurbineWorker(
    WindModel wind,
    PowerCurve powerCurve,
    ITurbineStateSink sink,
    IOptions<TurbineOptions> options,
    IOptions<FaultOptions> faults,
    TimeProvider timeProvider,
    ILogger<TurbineWorker> logger) : BackgroundService
{
    private TurbineState? _state;

    public override Task StartAsync(CancellationToken cancellationToken)
    {
        // Publish the first state before any client can connect: the registers never show a zero
        // that the model did not calculate (architecture rule 2). This worker is registered before the Modbus device.
        var turbine = options.Value;
        logger.LogInformation(
            "Turbine {TurbineId}, type {Type}: rated {RatedPowerKw} kW, cut-in {CutInMs} m/s, cut-out {CutOutMs} m/s, power table {PowerTable}",
            turbine.Id, turbine.Type,powerCurve.RatedPowerKw, powerCurve.CutInMs, powerCurve.CutOutMs, turbine.SelectedType.PowerTable);

        _state = TurbineState.Start(wind.CurrentMs, powerCurve);
        Publish(_state);
        return base.StartAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var period = options.Value.TickPeriod;
        var state = _state ?? throw new InvalidOperationException("StartAsync must run before ExecuteAsync.");

        // The timer takes its time from TimeProvider, so tests can drive it with a fake clock (architecture rule 7).
        using var timer = new PeriodicTimer(period, timeProvider);
        var startedAt = timeProvider.GetTimestamp();
        var frozenLogged = false;
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            // Fault S-03: the logic stops, the registers keep their last values, the server keeps answering.
            if (faults.Value.IsFrozen(timeProvider.GetElapsedTime(startedAt)))
            {
                if (!frozenLogged)
                {
                    logger.LogWarning("Fault injected: controller logic frozen at heartbeat {Heartbeat}; the Modbus server still answers", state.Heartbeat);
                    frozenLogged = true;
                }

                continue;
            }

            wind.Advance(period);
            state = state.Next(wind.CurrentMs, powerCurve);
            Publish(state);
        }
    }

    private void Publish(TurbineState state)
    {
        sink.Publish(state);

        logger.LogInformation(
            "Wind {WindSpeedMs:F1} m/s, active power {ActivePowerKw:F1} kW, heartbeat {Heartbeat}",
            state.WindSpeedMs, state.ActivePowerKw, state.Heartbeat);
    }
}
