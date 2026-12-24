using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ScadaLab.Acquisition.Api;

/// <summary>Forwards the tag changes from <see cref="ITagValues"/>, collected over a short window, to the subscribers of each topic of <see cref="TelemetryHub"/>.</summary>
/// <remarks>
/// Design: an adapter on the delivery port. It subscribes to <see cref="ITagValues.Changes"/> like any other consumer
/// and turns each batch into one hub message per topic; one without subscribers costs no traffic; polling neither knows nor waits for it (ADR-0013).
/// </remarks>
internal sealed class TelemetryBroadcaster(
    ITagValues values,
    IHubContext<TelemetryHub, ITelemetryClient> hub,
    ILogger<TelemetryBroadcaster> logger) : BackgroundService
{
    /// <summary>
    /// One poll changes many tags within milliseconds; the window gathers them into one message. A tenth of a second is
    /// our choice: short next to the poll period of one second (ADR-0038).
    /// </summary>
    private static readonly TimeSpan Window = TimeSpan.FromMilliseconds(100);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Broadcasting tag changes on {Route}, telemetry hub {Version}", TelemetryHub.Route, TelemetryHub.Version);

        var topics = new TopicMessages();
        try
        {
            await foreach (var changes in values.Changes(Window, stoppingToken))
            {
                foreach (var message in topics.Next(changes))
                {
                    await hub.Clients.Group(message.Topic).TagsChanged(message);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping: the end of the stream is expected.
        }
    }
}
