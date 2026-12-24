using Microsoft.Extensions.Options;
using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.Modbus;
using ScadaLab.Simulator.Turbine;
using ScadaLab.Simulator.Weather;

namespace ScadaLab.Simulator.ServicePort;

/// <summary>
/// The turbine's service port (ADR-0032): what an engineer's laptop on the controller would see and switch.
/// HTTP over a Unix domain socket; no network reaches it, the SCADA least of all (architecture rule 3, LAB-05).
/// </summary>
/// <remarks>
/// Design: thin adapter. The endpoints translate HTTP into calls on <see cref="FaultSwitches"/> and
/// <see cref="LatestState"/> and back; they hold no rules of their own, so the rules stay testable without HTTP.
/// </remarks>
internal static class ServicePortEndpoints
{
    /// <summary>The log category of service port events: the controller's event log.</summary>
    public const string LogCategory = "ScadaLab.Simulator.ServicePort";

    public static void MapServicePort(this IEndpointRouteBuilder app)
    {
        var logger = app.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(LogCategory);

        app.MapGet("/state", (TurbineView view) => view.Now());

        // POST switches a fault on, DELETE switches it off. Both are idempotent: repeating one changes nothing,
        // and only a real change is written to the event log.
        app.MapPost("/faults/freeze", (FaultSwitches switches, TurbineView view) =>
        {
            var changed = switches.Freeze();
            if (changed)
            {
                logger.LogWarning("Service port: freeze ON at heartbeat {Heartbeat}; registers keep their values, Modbus still answers",
                    view.Heartbeat);
            }

            return new ChangeDto(changed, view.Now());
        });
        app.MapDelete("/faults/freeze", (FaultSwitches switches, TurbineView view) =>
        {
            var changed = switches.Unfreeze();
            if (changed)
            {
                logger.LogWarning("Service port: freeze OFF at heartbeat {Heartbeat}; the logic runs again", view.Heartbeat);
            }

            return new ChangeDto(changed, view.Now());
        });

        // The turbine is lost for everyone who reads it over Modbus; this port stays, so it can be brought back (ADR-0035).
        app.MapPost("/faults/offline", (ModbusDevice modbus, TurbineView view) =>
        {
            var changed = modbus.GoOffline();
            if (changed)
            {
                logger.LogWarning("Service port: offline ON; the Modbus port is closed, the turbine runs on");
            }

            return new ChangeDto(changed, view.Now());
        });
        app.MapDelete("/faults/offline", (ModbusDevice modbus, TurbineView view) =>
        {
            var changed = modbus.GoOnline();
            if (changed)
            {
                logger.LogWarning("Service port: offline OFF; the Modbus port listens again");
            }

            return new ChangeDto(changed, view.Now());
        });

        // The turbine makes less or more power than the wind gives: values the SCADA has to compare to notice (ADR-0040).
        app.MapPut("/faults/power", (PowerDto body, FaultSwitches switches, TurbineView view) =>
        {
            if (!FaultSwitches.IsValidPower(body.Percent))
            {
                return Results.Problem(
                    $"{FaultSwitches.PowerRange} Got {body.Percent}.",
                    statusCode: StatusCodes.Status400BadRequest, title: "Power out of range");
            }

            var changed = switches.ChangePower(body.Percent);
            if (changed)
            {
                logger.LogWarning("Service port: power changed to {Percent} % of what the wind gives", body.Percent);
            }

            return Results.Ok(new ChangeDto(changed, view.Now()));
        });
        app.MapDelete("/faults/power", (FaultSwitches switches, TurbineView view) =>
        {
            var changed = switches.RestorePower();
            if (changed)
            {
                logger.LogWarning("Service port: full power again");
            }

            return new ChangeDto(changed, view.Now());
        });

        // PUT holds the wind at a speed until DELETE gives it back to the model. The weather, not a fault: a lab knob
        // for a storm above cut-out or a calm below cut-in. Takes effect at the next tick.
        app.MapPut("/wind", (WindDto body, WindOverride wind, TurbineView view) =>
        {
            if (!WindOverride.IsValid(body.SpeedMs))
            {
                return Results.Problem(
                    $"Wind speed must be from 0 to {WindOverride.MaxMs} m/s, got {body.SpeedMs}.",
                    statusCode: StatusCodes.Status400BadRequest, title: "Wind speed out of range");
            }

            var was = view.WindSpeedMs;
            var changed = wind.Hold(body.SpeedMs);
            if (changed)
            {
                logger.LogWarning("Service port: wind held at {WindMs:F1} m/s by hand (it was {WasMs:F1} m/s)", body.SpeedMs, was);
            }

            return Results.Ok(new ChangeDto(changed, view.Now()));
        });
        app.MapDelete("/wind", (WindOverride wind, TurbineView view) =>
        {
            var held = wind.HeldMs;
            var changed = wind.Release();
            if (changed)
            {
                logger.LogWarning("Service port: wind back to the model, which goes on from {WindMs:F1} m/s", held);
            }

            return new ChangeDto(changed, view.Now());
        });
    }
}

/// <summary>Builds the answer of the service port from the turbine's parts.</summary>
internal sealed class TurbineView(
    IOptions<TurbineOptions> options, PowerCurve powerCurve, LatestState latest, FaultSwitches switches, WindOverride wind,
    ModbusDevice modbus)
{
    /// <summary>The heartbeat of the last published state; null before the first one.</summary>
    public ushort? Heartbeat => latest.Current?.State.Heartbeat;

    /// <summary>The wind of the last published state; null before the first one.</summary>
    public double? WindSpeedMs => latest.Current?.State.WindSpeedMs;

    public StateDto Now()
    {
        var turbine = options.Value;
        var snapshot = latest.Current;
        return new StateDto(
            turbine.Id,
            turbine.Type,
            powerCurve.RatedPowerKw,
            snapshot?.State.WindSpeedMs,
            snapshot?.State.ActivePowerKw,
            snapshot?.State.Heartbeat,
            snapshot?.PublishedAt,
            new FaultsDto(switches.IsFrozen, switches.FrozenSince, modbus.IsOffline, switches.PowerPercent),
            wind.HeldMs);
    }
}

/// <summary>
/// The body of <c>GET /state</c>. Values are null until the first state has been published.
/// <see cref="WindHeldMs"/>: the wind speed held by hand, null while the wind model runs.
/// </summary>
internal sealed record StateDto(
    string Id,
    string Type,
    double RatedPowerKw,
    double? WindSpeedMs,
    double? ActivePowerKw,
    ushort? Heartbeat,
    DateTimeOffset? PublishedAt,
    FaultsDto Faults,
    double? WindHeldMs = null);

internal sealed record FaultsDto(bool Frozen, DateTimeOffset? FrozenSince, bool Offline = false, double? PowerPercent = null);

/// <summary>The body of <c>PUT /faults/power</c>.</summary>
internal sealed record PowerDto(double Percent);

/// <summary>The body of <c>PUT /wind</c>.</summary>
internal sealed record WindDto(double SpeedMs);

/// <summary>The body of a fault command: whether it changed anything, and the state after it.</summary>
internal sealed record ChangeDto(bool Changed, StateDto State);
