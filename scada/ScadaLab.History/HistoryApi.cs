using System.ComponentModel;
using System.Data.Common;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition;
using ScadaLab.History.Reading;

namespace ScadaLab.History;

/// <summary>The REST API of the history module (ADR-0015, ADR-0042): the OpenAPI document <c>history</c>.</summary>
public static class HistoryApi
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "history";

    /// <summary>
    /// The contract version of the <c>history</c> document (ADR-0018). Raise it with every contract change and add an
    /// entry to <c>docs/api/history-changelog.md</c>.
    /// </summary>
    public const string Version = "1.1.0";

    private const int DefaultPoints = 600;
    private const int MaxPoints = 5000;

    /// <summary>Maps the module's endpoints under <c>/api/v1/history</c>, in the <c>history</c> document.</summary>
    public static IEndpointRouteBuilder MapHistory(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        endpoints.MapGroup("/api/v1/history")
            .WithGroupName(DocumentName)
            .WithTags("History")
            .RequireAuthorization("plant.read") // ADR-0044
            .MapGet("/tags/{name}", GetTagHistory)
            .WithName("GetTagHistory")
            .WithSummary("What a tag was during a range of time, in not many more spans than a chart has places.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }

    internal static Results<Ok<TagHistoryResponse>, ProblemHttpResult> GetTagHistory(
        [Description("The tag name, e.g. WTG01.ActivePower; case-sensitive.")] string name,
        [Description("The start of the range, with its offset from UTC.")] DateTimeOffset from,
        [Description("The end of the range, after the start.")] DateTimeOffset to,
        [Description("How many places the chart has, 1 to 5000; 600 when left out. With more changes than that, neighbours of the same quality are merged.")] int? points,
        HistoryReader history,
        ITagValues current,
        ILogger<HistoryReader> logger)
    {
        if (to <= from)
        {
            return TypedResults.Problem("'to' must be after 'from'.", statusCode: StatusCodes.Status400BadRequest);
        }

        if (points is < 1 or > MaxPoints)
        {
            return TypedResults.Problem($"'points' must be from 1 to {MaxPoints}.", statusCode: StatusCodes.Status400BadRequest);
        }

        (from, to) = (from.ToUniversalTime(), to.ToUniversalTime());
        try
        {
            var held = history.Read(name, from, to);

            // Nothing in the range is an answer. A tag that neither the history nor the SCADA knows is a mistake.
            if (held.Count == 0 && !history.Knows(name) && current.Snapshot().Tags.All(t => t.Name != name))
            {
                return TypedResults.Problem($"There is no tag '{name}'.", statusCode: StatusCodes.Status404NotFound);
            }

            return TypedResults.Ok(new TagHistoryResponse(name, from, to, HistorySpans.Merge(held, from, to, points ?? DefaultPoints)));
        }
        catch (DbException exception)
        {
            logger.LogWarning(exception, "History: cannot read {Tag}", name);
            return TypedResults.Problem("The history cannot be read now.", statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }
}
