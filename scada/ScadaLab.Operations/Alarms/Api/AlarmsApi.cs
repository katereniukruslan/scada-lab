using System.ComponentModel;
using System.Data.Common;
using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging;
using ScadaLab.Operations.Alarms.Api;
using ScadaLab.Operations.Alarms.Storage;

// In the namespace of the module, like the other entry points: the host needs no `using` for the inside of a module.
namespace ScadaLab.Operations;

/// <summary>The REST API of the alarms and their hub (ADR-0015, ADR-0043): the OpenAPI document <c>alarms</c> and <see cref="AlarmsHub"/>.</summary>
public static class AlarmsApi
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "alarms";

    /// <summary>
    /// The contract version of the <c>alarms</c> document (ADR-0018). Raise it with every contract change and add an entry to
    /// <c>docs/api/alarms-changelog.md</c>.
    /// </summary>
    public const string Version = "3.0.0";

    private const int DefaultLimit = 100;
    private const int MaxLimit = 500;

    /// <summary>
    /// Maps the endpoints under <c>/api/v1/alarms</c>, in the <c>alarms</c> document, and the hub at <see cref="AlarmsHub.Route"/>.
    /// </summary>
    public static IEndpointRouteBuilder MapAlarms(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        var api = endpoints.MapGroup("/api/v1/alarms").WithGroupName(DocumentName).WithTags("Alarms")
            .RequireAuthorization("plant.read"); // ADR-0044

        api.MapGet("", GetAlarms)
            .WithName("GetAlarms")
            .WithSummary("All alarms that ask for something: active, or over and not acknowledged.")
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        api.MapGet("/log", GetAlarmLog)
            .WithName("GetAlarmLog")
            .WithSummary("What happened to the alarms, the newest first, page by page.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        api.MapPost("/{id}/acknowledge", AcknowledgeAlarm)
            .WithName("AcknowledgeAlarm")
            .WithSummary("The operator has seen the alarm. The new list comes through the hub.")
            .RequireAuthorization("alarms.acknowledge") // On top of the one above.
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        endpoints.MapHub<AlarmsHub>(AlarmsHub.Route).RequireAuthorization("plant.read");

        return endpoints;
    }

    internal static Results<Ok<AlarmListResponse>, ProblemHttpResult> GetAlarms(Alarms.AlarmList alarms)
    {
        var current = alarms.Current();

        // An empty list would say that all is well.
        return current.Sequence > 0
            ? TypedResults.Ok(AlarmListResponse.From(current))
            : TypedResults.Problem("The server has just started: the alarms are not known yet.", statusCode: StatusCodes.Status503ServiceUnavailable);
    }

    internal static Results<Ok<AlarmLogResponse>, ProblemHttpResult> GetAlarmLog(
        [Description("Only lines older than the one with this id; left out: the newest.")] long? before,
        [Description("How many lines at most, 1 to 500; 100 when left out.")] int? limit,
        AlarmLog log,
        ILogger<AlarmLog> logger)
    {
        if (limit is < 1 or > MaxLimit)
        {
            return TypedResults.Problem($"'limit' must be from 1 to {MaxLimit}.", statusCode: StatusCodes.Status400BadRequest);
        }

        try
        {
            return TypedResults.Ok(new AlarmLogResponse([.. log.Read(before, limit ?? DefaultLimit).Select(t =>
                new AlarmLogLineResponse(t.Id, t.At, t.Alarm, t.Subject, t.Condition, t.Priority, t.Transition, t.Number, t.UserName))]));
        }
        catch (DbException exception)
        {
            logger.LogWarning(exception, "Alarms: cannot read the log");
            return TypedResults.Problem("The log of alarms cannot be read now.", statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    internal static Results<NoContent, ProblemHttpResult> AcknowledgeAlarm(
        [Description("The id of the alarm, e.g. WTG05.OverPower; case-sensitive.")] string id, AcknowledgeRequest request, ClaimsPrincipal user,
        Alarms.AlarmList alarms)
    {
        // ALARM-1: zero is the internal number before the first occurrence.
        if (request.Number <= 0)
            return TypedResults.Problem("An occurrence number must be positive.", statusCode: StatusCodes.Status400BadRequest);

        return alarms.Acknowledge(id, request.Number, UserOf(user)) switch
        {
            Alarms.AcknowledgeResult.Accepted => TypedResults.NoContent(),
            Alarms.AcknowledgeResult.Unknown => TypedResults.Problem($"There is no alarm '{id}'.", statusCode: StatusCodes.Status404NotFound),
            _ => TypedResults.Problem(
                "The alarm has changed since: look at it again before you acknowledge it.", statusCode: StatusCodes.Status409Conflict),
        };
    }

    // From the session, never from the request: nobody acknowledges in the name of another. The standard claims, so this
    // module does not know ScadaLab.Access.
    private static Alarms.AlarmUser UserOf(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier) is { } id && user.FindFirstValue(ClaimTypes.Name) is { } name
            ? new(long.Parse(id, CultureInfo.InvariantCulture), name)
            : throw new InvalidOperationException("The endpoint asks for a permission, so there must be a user.");
}
