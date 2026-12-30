using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using ScadaLab.Operations.Alarms;
using ScadaLab.Operations.Alarms.Api;
using ScadaLab.Operations.Alarms.Storage;
using ScadaLab.Operations.ExpectedPower;

namespace ScadaLab.Operations;

/// <summary>The entry point of the operations module: the only public way in (ADR-0013, ADR-0040).</summary>
public static class OperationsModule
{
    /// <summary>
    /// Registers the calculated tags of the turbines and the alarms, configured in the <c>Operations</c> section. The host must have added
    /// the acquisition and the plant structure modules.
    /// </summary>
    public static IServiceCollection AddOperations(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<ExpectedPowerOptions>()
            .Bind(configuration.GetSection(ExpectedPowerOptions.SectionName))
            .Validate(o => o.IsValid, $"{ExpectedPowerOptions.SectionName}: AllowedShortfallPercent must be above 0 and below 100.")
            .ValidateOnStart();
        services.AddHostedService<TurbinePowerWorker>();

        services.AddOptions<AlarmOptions>()
            .Bind(configuration.GetSection(AlarmOptions.SectionName))
            .Validate(o => o.IsValid, $"{AlarmOptions.SectionName}: File must be set, Retention above zero, delays not negative.")
            .ValidateOnStart();
        services.AddDbContextFactory<AlarmDbContext>((sp, db) =>
        {
            var file = Path.Combine(
                sp.GetRequiredService<IHostEnvironment>().ContentRootPath, sp.GetRequiredService<IOptions<AlarmOptions>>().Value.File);
            db.UseSqlite($"Data Source={file}");
            // The SQL is for debugging, and a failure is reported once, by the log itself.
            db.ConfigureWarnings(w => w.Log(
                (RelationalEventId.CommandExecuted, LogLevel.Debug),
                (RelationalEventId.CommandError, LogLevel.Debug),
                (RelationalEventId.ConnectionError, LogLevel.Debug),
                (CoreEventId.SaveChangesFailed, LogLevel.Debug)));
        });
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<AlarmScan>();
        services.AddSingleton<AlarmLog>();
        services.AddSingleton<AlarmList>();
        return services;
    }

    /// <summary>
    /// Starts looking for alarms, writing their log and sending them to the hub, after <see cref="AddOperations"/> and
    /// <c>AddSignalR()</c> of the host. A file that cannot be written
    /// never stops the server.
    /// </summary>
    public static IServiceCollection AddAlarmWatching(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        return services.AddHostedService<AlarmWorker>().AddHostedService<AlarmBroadcaster>().AddHostedService<AlarmLogBroadcaster>();
    }
}
