using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition;
using ScadaLab.History.Storage;

namespace ScadaLab.History.Collecting;

/// <summary>Drives the <see cref="HistoryCollector"/>: once a second, and once more when the server stops.</summary>
/// <remarks>Design: imperative shell. When to write is here, what to write is in the collector, which tests call without a timer.</remarks>
internal sealed class HistoryWorker(
    ITagValues values, IDbContextFactory<HistoryDbContext> database, HistoryCleaner cleaner, TimeProvider time,
    ILogger<HistoryCollector> logger) : BackgroundService
{
    /// <summary>One transaction a second: what a crash can cost (ADR-0042).</summary>
    private static readonly TimeSpan Period = TimeSpan.FromSeconds(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await using var collector = new HistoryCollector(values, database, time, logger);
        using var timer = new PeriodicTimer(Period, time);
        try
        {
            do
            {
                await collector.CollectAsync();
                cleaner.CleanIfDue(); // After the write, on the same thread: SQLite has one writer at a time.
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping: write what has come since the last tick.
            await collector.CollectAsync();
        }
    }
}
