using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using ScadaLab.Access.Sessions;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access;

/// <summary>The entry point of the access module: the only public way in (ADR-0013, ADR-0044).</summary>
public static class AccessModule
{
    /// <summary>
    /// Registers users and sessions, configured in the <c>Access</c> section, and closes every endpoint and hub that does not
    /// say otherwise: <c>RequireAuthorization("&lt;permission&gt;")</c> or <c>AllowAnonymous()</c>.
    /// </summary>
    public static IServiceCollection AddAccess(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<AccessOptions>()
            .Bind(configuration.GetSection(AccessOptions.SectionName))
            .Validate(o => !string.IsNullOrWhiteSpace(o.File), $"{AccessOptions.SectionName}: File must be set.")
            .ValidateOnStart();
        services.AddDbContextFactory<AccessDbContext>((sp, db) =>
        {
            var file = Path.Combine(
                sp.GetRequiredService<IHostEnvironment>().ContentRootPath, sp.GetRequiredService<IOptions<AccessOptions>>().Value.File);
            db.UseSqlite($"Data Source={file}");
            // The SQL is for debugging, and a failure is reported once, by its caller.
            db.ConfigureWarnings(w => w.Log(
                (RelationalEventId.CommandExecuted, LogLevel.Debug),
                (RelationalEventId.CommandError, LogLevel.Debug),
                (RelationalEventId.ConnectionError, LogLevel.Debug),
                (CoreEventId.SaveChangesFailed, LogLevel.Debug)));
        });
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<UserDirectory>();
        services.AddSingleton<SessionStore>();
        // What AddAuthentication() does, without Data Protection: it would write keys to the disk that nothing here uses.
        services.AddAuthenticationCore(options => options.DefaultScheme = SessionAuthenticationHandler.SchemeName);
        services.AddWebEncoders();
        new AuthenticationBuilder(services)
            .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationHandler.SchemeName, configureOptions: null);
        services.AddAuthorization(PermissionPolicies.Configure);
        services.AddSingleton<IAuthorizationMiddlewareResultHandler, RefusalRecorder>();
        services.AddSingleton<HubGuard>();
        services.Configure<HubOptions>(options => options.AddFilter<HubGuard>()); // For every hub of every module.
        return services;
    }

    /// <summary>
    /// Creates or updates the file when the server starts, after <see cref="AddAccess"/>, and watches the open hubs. If that fails nobody can log in,
    /// but the server runs: acquisition, history and alarms do not need users.
    /// </summary>
    public static IServiceCollection AddAccessStorage(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        return services.AddHostedService<Opener>().AddHostedService(sp => sp.GetRequiredService<HubGuard>());
    }

    private sealed class Opener(UserDirectory users, ILogger<Opener> logger) : IHostedService
    {
        public Task StartAsync(CancellationToken cancellationToken)
        {
            try
            {
                users.Open();
                if (!users.List().Any()) logger.LogWarning("Access: there are no users yet, add one with `users add` (COMMANDS.md)");
            }
            catch (Exception exception) // The recovery point: see above.
            {
                logger.LogCritical(exception, "Access: cannot open the file, nobody can log in until the next start");
            }

            return Task.CompletedTask;
        }

        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
