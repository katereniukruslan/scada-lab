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

    public static void MapLab(this IEndpointRouteBuilder app)
    {
        var turbines = app.MapGroup("/api/v1/lab/turbines");

        turbines.MapGet("", (TurbineServicePort port, CancellationToken stop) => port.ListAsync(stop));

        turbines.MapPut("{id}/offline", (string id, TurbineServicePort port, CancellationToken stop) =>
            RunAsync(id, port, () => port.SetOfflineAsync(id, offline: true, stop)));
        turbines.MapDelete("{id}/offline", (string id, TurbineServicePort port, CancellationToken stop) =>
            RunAsync(id, port, () => port.SetOfflineAsync(id, offline: false, stop)));

        turbines.MapPut("{id}/wind", (string id, WindRequest wind, TurbineServicePort port, CancellationToken stop) =>
            wind.SpeedMs is >= 0 and <= MaxWindMs
                ? RunAsync(id, port, () => port.SetWindAsync(id, wind.SpeedMs, stop))
                : Task.FromResult(Results.Problem($"Wind speed must be from 0 to {MaxWindMs} m/s.",
                    statusCode: StatusCodes.Status400BadRequest)));
        turbines.MapDelete("{id}/wind", (string id, TurbineServicePort port, CancellationToken stop) =>
            RunAsync(id, port, () => port.SetWindAsync(id, speedMs: null, stop)));
    }

    private static async Task<IResult> RunAsync(string id, TurbineServicePort port, Func<Task<LabTurbine>> command)
    {
        if (!port.Exists(id))
        {
            return Results.Problem("No such turbine runs on this machine.", statusCode: StatusCodes.Status404NotFound);
        }

        try
        {
            return Results.Ok(await command());
        }
        catch (TurbineUnavailableException e)
        {
            return Results.Problem(e.Message, statusCode: StatusCodes.Status502BadGateway);
        }
    }
}

/// <summary>The body of <c>PUT …/wind</c>.</summary>
internal sealed record WindRequest(double SpeedMs);
