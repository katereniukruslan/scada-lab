using System.ComponentModel;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using ScadaLab.Acquisition.Api;

namespace ScadaLab.Acquisition;

/// <summary>
/// The REST API and the live data hub the acquisition module publishes (ADR-0015, ADR-0018): the OpenAPI document
/// <c>telemetry</c> and <see cref="TelemetryHub"/>. Both are adapters on <see cref="ITagValues"/>.
/// </summary>
public static class TelemetryApi
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "telemetry";

    /// <summary>
    /// The contract version of the <c>telemetry</c> document, not of "the API": every module document has its own
    /// (ADR-0018). Raise it with every contract change and add an entry to <c>docs/api/telemetry-changelog.md</c>.
    /// </summary>
    public const string Version = "3.2.0";

    /// <summary>
    /// Maps the module's endpoints under <c>/api/v1</c>, in the <c>telemetry</c> document, and the hub at
    /// <see cref="TelemetryHub.Route"/>. The host must have called <c>AddSignalR()</c>.
    /// </summary>
    public static IEndpointRouteBuilder MapTelemetry(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        // Every REST endpoint of the module goes through this group, so none can miss its document (ADR-0015, ADR-0018).
        // The hub below is not REST: it is outside the group and outside the OpenAPI document.
        var api = endpoints.MapGroup("/api/v1")
            .WithGroupName(DocumentName)
            .WithTags("Telemetry")
            .RequireAuthorization("plant.read"); // ADR-0044

        api.MapGet("/tags", GetTags)
            .WithName("GetTags")
            .WithSummary("Current values of all tags, or of one device, with quality and timestamps.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        endpoints.MapHub<TelemetryHub>(TelemetryHub.Route).RequireAuthorization("plant.read");

        return endpoints;
    }

    internal static Results<Ok<TagSnapshotResponse>, ProblemHttpResult> GetTags(
        [Description("Only the tags of this device, e.g. WTG03; case-sensitive. Left out: all tags.")] string? device,
        ITagValues values)
    {
        var snapshot = values.Snapshot();
        if (device is null)
        {
            return TypedResults.Ok(TagSnapshotResponse.From(snapshot));
        }

        // The sequence stays the one of all changes: the messages of a device's topic count the same way.
        var tags = snapshot.Tags.Where(t => Topics.DeviceOf(t.Name) == device).ToArray();
        return tags.Length > 0
            ? TypedResults.Ok(TagSnapshotResponse.From(snapshot with { Tags = tags }))
            : TypedResults.Problem($"No tag belongs to the device '{device}'.", statusCode: StatusCodes.Status404NotFound);
    }
}
