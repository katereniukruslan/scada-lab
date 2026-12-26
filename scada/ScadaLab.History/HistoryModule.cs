using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using ScadaLab.History.Collecting;
using ScadaLab.History.Reading;
using ScadaLab.History.Storage;

namespace ScadaLab.History;

/// <summary>The entry point of the history module: the only public way in (ADR-0013, ADR-0042).</summary>
public static class HistoryModule
{
    /// <summary>
    /// Registers the history file configured in the <c>History</c> section and reading from it. The host must have added
    /// the acquisition module.
    /// </summary>
    public static IServiceCollection AddHistory(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<HistoryOptions>()
            .Bind(configuration.GetSection(HistoryOptions.SectionName))
            .Validate(o => !string.IsNullOrWhiteSpace(o.File), $"{HistoryOptions.SectionName}:File is empty.")
            .Validate(o => o.Retention > TimeSpan.Zero, $"{HistoryOptions.SectionName}:Retention must be above zero.")
            .ValidateOnStart();

        services.AddDbContextFactory<HistoryDbContext>((sp, db) =>
        {
            var file = Path.Combine(
                sp.GetRequiredService<IHostEnvironment>().ContentRootPath, sp.GetRequiredService<IOptions<HistoryOptions>>().Value.File);
            db.UseSqlite($"Data Source={file}");
            // One write a second: its SQL is for debugging, and a failure is reported once, by the collector.
            db.ConfigureWarnings(w => w.Log(
                (RelationalEventId.CommandExecuted, LogLevel.Debug),
                (RelationalEventId.CommandError, LogLevel.Debug),
                (RelationalEventId.ConnectionError, LogLevel.Debug),
                (CoreEventId.SaveChangesFailed, LogLevel.Debug)));
        });

        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<HistoryReader>();
        services.AddSingleton<HistoryCleaner>();
        return services;
    }

    /// <summary>
    /// Starts collecting all tag changes into the file, after <see cref="AddHistory"/>. A file that cannot be written never
    /// stops the server.
    /// </summary>
    public static IServiceCollection AddHistoryCollecting(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        return services.AddHostedService<HistoryWorker>();
    }
}
