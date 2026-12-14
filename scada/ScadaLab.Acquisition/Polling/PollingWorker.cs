using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// Polls every device on its own period. One poll per device, whatever the number of viewers (architecture rule 5).
/// Knows devices only through the <see cref="IDeviceReader"/> port.
/// </summary>
internal sealed class PollingWorker(
    IEnumerable<IDeviceReader> devices,
    QualityOptions quality,
    TagStore store,
    TimeProvider timeProvider,
    ILoggerFactory loggerFactory) : BackgroundService
{
    // One task per device: a device that hangs does not delay the others.
    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(devices.Select(device => PollDeviceAsync(device, stoppingToken)));

    private async Task PollDeviceAsync(IDeviceReader device, CancellationToken stoppingToken)
    {
        var logger = loggerFactory.CreateLogger($"ScadaLab.Acquisition.{device.Name}");
        var poller = new DevicePoller(device, quality, store, logger);
        poller.PublishInitialValues();

        logger.LogInformation("Polling {Device} at {Endpoint}, every {Period}", device.Name, device.Endpoint, device.PollPeriod);

        // Time through TimeProvider (architecture rule 7): tests can drive the loop with a fake clock.
        using var timer = new PeriodicTimer(device.PollPeriod, timeProvider);
        do
        {
            await poller.PollAsync(timeProvider.GetUtcNow(), stoppingToken);
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
