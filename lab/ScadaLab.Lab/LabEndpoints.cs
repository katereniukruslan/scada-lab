using Microsoft.AspNetCore.Http.HttpResults;

namespace ScadaLab.Lab;

/// <summary>The REST API of the Lab screens (ADR-0035).</summary>
/// <remarks>
/// Commands are PUT and DELETE, never POST: a browser asks permission (CORS preflight) before it sends them from another
/// site, and this service gives none, so a foreign page cannot switch a turbine off.
/// </remarks>
internal static class LabEndpoints
{
    // The same bound as the simulator's service port: checked here to answer 400 with a reason.
    private const double MaxWindMs = 60;

    /// <summary>The limit of the service port of the simulator.</summary>
    private const double MaxPowerPercent = 130;

    /// <summary>The OpenAPI document, group and frontend domain name (ADR-0015).</summary>
    public const string DocumentName = "lab";

    /// <summary>The contract version of the <c>lab</c> document (ADR-0018); its changes are in <c>docs/api/lab-changelog.md</c>.</summary>
    public const string Version = "2.0.0";

    public static void MapLab(this IEndpointRouteBuilder app)
    {
        var turbines = app.MapGroup("/api/v1/lab/turbines")
            .WithGroupName(DocumentName)
            .WithTags("Lab");

        turbines.MapGet("", (TurbineServicePort port, CancellationToken stop) => port.ListAsync(stop))
            .WithName("GetTurbines")
            .WithSummary("The simulated turbines of this machine and what the Lab did to them.");

        Command(turbines.MapPut("{id}/offline", (string id, TurbineServicePort port, CancellationToken stop) =>
                RunAsync(id, port, () => port.SetOfflineAsync(id, offline: true, stop))))
            .WithName("DisconnectTurbine")
            .WithSummary("Closes the Modbus port of a turbine; the turbine runs on.");
        Command(turbines.MapDelete("{id}/offline", (string id, TurbineServicePort port, CancellationToken stop) =>
                RunAsync(id, port, () => port.SetOfflineAsync(id, offline: false, stop))))
            .WithName("ConnectTurbine")
            .WithSummary("Opens the Modbus port of a turbine again.");

        Command(turbines.MapPut("{id}/wind", (string id, WindRequest wind, TurbineServicePort port, CancellationToken stop) =>
                HoldWindAsync(id, wind.SpeedMs, port, stop)))
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithName("HoldWind")
            .WithSummary("Holds the wind of a turbine at a speed from 0 to 60 m/s.");



        Command(turbines.MapDelete("{id}/wind", (string id, TurbineServicePort port, CancellationToken stop) =>
                RunAsync(id, port, () => port.SetWindAsync(id, speedMs: null, stop))))
            .WithName("ReleaseWind")
            .WithSummary("Gives the wind of a turbine back to the wind model.");

        Command(turbines.MapPut("{id}/power", (string id, PowerRequest power, TurbineServicePort port, CancellationToken stop) =>
                ChangePowerAsync(id, power.Percent, port, stop)))
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithName("ChangePower")
            .WithSummary("Lets a turbine make less or more than the power its wind gives, from 0 to 130 %, but not 100.");
        Command(turbines.MapDelete("{id}/power", (string id, TurbineServicePort port, CancellationToken stop) =>
                RunAsync(id, port, () => port.SetPowerAsync(id, percent: null, stop))))
            .WithName("RestorePower")
            .WithSummary("Gives a turbine its full power back.");
    }

    /// <summary>What every command can answer besides the new state of the turbine.</summary>
    private static RouteHandlerBuilder Command(RouteHandlerBuilder endpoint) => endpoint
        .ProducesProblem(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status502BadGateway);

    private static async Task<Results<Ok<LabTurbine>, ProblemHttpResult>> HoldWindAsync(
        string id, double speedMs, TurbineServicePort port, CancellationToken stop) =>
        speedMs is >= 0 and <= MaxWindMs
            ? await RunAsync(id, port, () => port.SetWindAsync(id, speedMs, stop))
            : TypedResults.Problem($"Wind speed must be from 0 to {MaxWindMs} m/s.",
                statusCode: StatusCodes.Status400BadRequest);

    private static async Task<Results<Ok<LabTurbine>, ProblemHttpResult>> ChangePowerAsync(
        string id, double percent, TurbineServicePort port, CancellationToken stop) =>
        percent is >= 0 and <= MaxPowerPercent and not 100
            ? await RunAsync(id, port, () => port.SetPowerAsync(id, percent, stop))
            : TypedResults.Problem($"Power must be from 0 to {MaxPowerPercent} %, but not 100: that is full power.",
                statusCode: StatusCodes.Status400BadRequest);

    private static async Task<Results<Ok<LabTurbine>, ProblemHttpResult>> RunAsync(
        string id, TurbineServicePort port, Func<Task<ReachableTurbine>> command)
    {
        if (!port.Exists(id))
        {
            return TypedResults.Problem("No such turbine runs on this machine.", statusCode: StatusCodes.Status404NotFound);
        }

        try
        {
            return TypedResults.Ok<LabTurbine>(await command());
        }
        catch (TurbineUnavailableException e)
        {
            return TypedResults.Problem(e.Message, statusCode: StatusCodes.Status502BadGateway);
        }
    }
}

/// <summary>The body of <c>PUT …/wind</c>.</summary>
internal sealed record WindRequest(double SpeedMs);

/// <summary>The body of <c>PUT …/power</c>.</summary>
internal sealed record PowerRequest(double Percent);
