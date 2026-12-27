using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;

namespace ScadaLab.Operations.Alarms.Api;

/// <summary>Sends the list to every client of the hub when it changes.</summary>
/// <remarks>Design: an adapter on <see cref="AlarmList"/>, which knows nothing of SignalR.</remarks>
internal sealed class AlarmBroadcaster(AlarmList alarms, IHubContext<AlarmsHub, IAlarmsClient> hub) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            for (var sent = 0L; ;)
            {
                var list = await alarms.NewerThanAsync(sent, stoppingToken);
                await hub.Clients.All.AlarmsChanged(AlarmListResponse.From(list));
                sent = list.Sequence;
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping.
        }
    }
}
