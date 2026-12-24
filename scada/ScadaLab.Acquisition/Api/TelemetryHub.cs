using Microsoft.AspNetCore.SignalR;

namespace ScadaLab.Acquisition.Api;

/// <summary>
/// The live data hub at <c>/hubs/telemetry</c>: a client subscribes to topics and the server pushes their tag changes
/// (ADR-0006, ADR-0038). A topic is a device name such as <c>WTG03</c>, or <c>all</c>. Without a subscription nothing comes.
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
    public const string Version = "3.0.0";

    /// <summary>
    /// Subscribes this connection to a topic. Subscribe first and ask for the snapshot after the answer, otherwise the
    /// changes in between are lost. A new connection has no subscriptions: subscribe again after a reconnect.
    /// </summary>
    /// <param name="topic">
    /// A device name or <c>all</c>, case-sensitive. A device that does not exist is no error here, it just never sends;
    /// <c>GET /api/v1/tags?device=</c> answers 404 for it.
    /// </param>
    public Task Subscribe(string topic) => Groups.AddToGroupAsync(Context.ConnectionId, Checked(topic), Context.ConnectionAborted);

    /// <summary>Ends a subscription; no error when there is none.</summary>
    public Task Unsubscribe(string topic) => Groups.RemoveFromGroupAsync(Context.ConnectionId, Checked(topic), Context.ConnectionAborted);

    // The text of a HubException is sent to the client; any other exception reaches it without details.
    private static string Checked(string topic) =>
        string.IsNullOrWhiteSpace(topic) ? throw new HubException("A topic is required: a device name or 'all'.") : topic;
}

/// <summary>The messages a client of <see cref="TelemetryHub"/> receives. Each method name is the message name on the wire.</summary>
public interface ITelemetryClient
{
    /// <summary>Tags changed: their new values, qualities or reasons (report by exception, ADR-0006).</summary>
    Task TagsChanged(TagsChangedMessage message);
}

/// <summary>The payload of <c>TagsChanged</c>: the client that has <paramref name="Previous"/> gets to <paramref name="Sequence"/>.</summary>
/// <param name="Topic">The subscription the message belongs to; a client with several must keep them apart.</param>
/// <param name="Previous">
/// The last sequence sent for this topic. Other devices may have changed since, so it need not be next to the first
/// change here. Greater than the client's own: changes were lost, and only a new
/// snapshot helps (ADR-0038).
/// </param>
/// <param name="Sequence">
/// The number of the last change in the message, the same counter as <c>sequence</c> in <c>GET /api/v1/tags</c>
/// (ADR-0006). Not the contract version (<see cref="TelemetryHub.Version"/>).
/// </param>
/// <param name="Changes">
/// The changed tags as of <paramref name="Sequence"/>, each tag once, in the same shape as in <c>GET /api/v1/tags</c>.
/// </param>
public sealed record TagsChangedMessage(string Topic, long Previous, long Sequence, IReadOnlyList<TagValueResponse> Changes);
