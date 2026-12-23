using Microsoft.AspNetCore.SignalR;

namespace ScadaLab.Acquisition.Api;

/// <summary>
/// The live data hub at <c>/hubs/telemetry</c>: the server pushes every tag change to every connected client
/// (ADR-0006). Clients call nothing on it in stage 0.
/// </summary>
/// <remarks>
/// A contract of its own, not part of the OpenAPI document: <c>telemetry hub</c>, with its own version and changelog
/// <c>docs/api/telemetry-hub-changelog.md</c>, which also describes the messages (ADR-0018, Deviations 2026-12-14).
/// Design: strongly typed hub. The methods a client receives are the <see cref="ITelemetryClient"/> interface, so a
/// misspelt method name is a compile error, not a message nobody listens to.
/// </remarks>
public sealed class TelemetryHub : Hub<ITelemetryClient>
{
    /// <summary>The route of the hub, outside <c>/api/v1</c> (ADR-0018).</summary>
    public const string Route = "/hubs/telemetry";

    /// <summary>
    /// The contract version of the telemetry hub, not of the REST API: they change independently (ADR-0018). Raise it
    /// with every change of a message and add an entry to <c>docs/api/telemetry-hub-changelog.md</c>.
    /// </summary>
    public const string Version = "2.1.0";
}

/// <summary>The messages a client of <see cref="TelemetryHub"/> receives. Each method name is the message name on the wire.</summary>
public interface ITelemetryClient
{
    /// <summary>One tag changed: its new value, quality or reason (report by exception, ADR-0006).</summary>
    Task TagChanged(TagChangeMessage message);
}

/// <summary>The payload of <c>TagChanged</c>.</summary>
/// <param name="Sequence">
/// The number of this change (ADR-0006): apply it only if it is greater than the snapshot's. The same sequence as
/// <c>sequence</c> in <c>GET /api/v1/tags</c>. Not the contract version (<see cref="TelemetryHub.Version"/>).
/// </param>
/// <param name="Tag">The tag after the change, in the same shape as in <c>GET /api/v1/tags</c>.</param>
public sealed record TagChangeMessage(long Sequence, TagValueResponse Tag)
{
    public static TagChangeMessage From(TagChange change) => new(change.Sequence, TagValueResponse.From(change.Value));
}
