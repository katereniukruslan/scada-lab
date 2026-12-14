using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using ScadaLab.Acquisition.Api;
using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition;

/// <summary>
/// The REST API the acquisition module publishes: its OpenAPI document <c>telemetry</c> (ADR-0015, ADR-0018).
/// </summary>
public static class TelemetryApi
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "telemetry";

    /// <summary>
    /// The contract version of the <c>telemetry</c> document, not of "the API": every module document has its own
    /// (ADR-0018). Raise it with every contract change and add an entry to <c>docs/api/telemetry-changelog.md</c>.
    /// </summary>
    public const string Version = "1.0.0";

    /// <summary>Maps the module's endpoints under <c>/api/v1</c>, in the <c>telemetry</c> document.</summary>
    public static IEndpointRouteBuilder MapTelemetry(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        // Every endpoint of the module goes through this group, so none can miss its document (ADR-0015, ADR-0018).
        var api = endpoints.MapGroup("/api/v1")
            .WithGroupName(DocumentName)
            .WithTags("Telemetry");

        api.MapGet("/tags", GetTags)
            .WithName("GetTags")
            .WithSummary("Current values of all tags with quality and timestamps.");

        return endpoints;
    }

    private static TagSnapshotResponse GetTags(TagStore store) => TagSnapshotResponse.From(store.Snapshot());
}
