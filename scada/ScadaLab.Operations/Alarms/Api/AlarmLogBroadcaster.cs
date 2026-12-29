using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using ScadaLab.Operations.Alarms.Storage;

namespace ScadaLab.Operations.Alarms.Api;

/// <summary>Tells every client of the hub that the log has new lines.</summary>
/// <remarks>
/// Apart from <see cref="AlarmBroadcaster"/>: the list is sent at once, its line is in the file up to a second later, or
/// much later when the disk fails.
/// </remarks>
internal sealed class AlarmLogBroadcaster(AlarmLog log, IHubContext<AlarmsHub, IAlarmsClient> hub) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var _ in log.Written.ReadAllAsync(stoppingToken)) await hub.Clients.All.AlarmLogWritten();
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping.
        }
    }
}
