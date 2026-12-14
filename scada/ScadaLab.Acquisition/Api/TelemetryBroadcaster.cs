using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ScadaLab.Acquisition.Api;

/// <summary>Forwards every tag change from <see cref="ITagValues"/> to all clients of <see cref="TelemetryHub"/>.</summary>
/// <remarks>
/// Design: an adapter on the delivery port. It subscribes to <see cref="ITagValues.Changes"/> like any other consumer
/// and turns each change into a hub message; polling neither knows nor waits for it (ADR-0013).
/// </remarks>
internal sealed class TelemetryBroadcaster(
    ITagValues values,
    IHubContext<TelemetryHub, ITelemetryClient> hub,
    ILogger<TelemetryBroadcaster> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Broadcasting tag changes on {Route}, telemetry hub {Version}", TelemetryHub.Route, TelemetryHub.Version);

        try
        {
            await foreach (var change in values.Changes(stoppingToken))
            {
                await hub.Clients.All.TagChanged(TagChangeMessage.From(change));
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping: the end of the stream is expected.
        }
    }
}
