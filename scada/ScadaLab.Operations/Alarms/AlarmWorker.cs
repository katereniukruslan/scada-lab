using Microsoft.Extensions.Hosting;
using ScadaLab.Acquisition;
using ScadaLab.Operations.Alarms.Storage;

namespace ScadaLab.Operations.Alarms;

/// <summary>Looks at the tags once a second and writes the log.</summary>
/// <remarks>
/// A timer and not the stream of changes: a delay ends without any change. Tags are polled once a second too, so a
/// snapshot misses nothing that lasts from one poll to the next.
/// </remarks>
internal sealed class AlarmWorker(ITagValues values, AlarmList alarms, AlarmLog log, TimeProvider time) : BackgroundService
{
    private static readonly TimeSpan Period = TimeSpan.FromSeconds(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Yield(); // The disk must not hold up the start of the server.
        alarms.Restore();
        using var timer = new PeriodicTimer(Period, time);
        try
        {
            do
            {
                alarms.Look(values.Snapshot().Tags);
                log.Write();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            log.Write(); // The host is stopping: an acknowledgement may have come since the last tick.
        }
    }
}
