using System.Collections.Concurrent;
using System.Data.Common;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ScadaLab.Access.Sessions;

/// <summary>
/// Closes the open hub connections of a session that ended or may read no more. SignalR asks who the user is only when a
/// connection opens, and it stays open for days. The browser connects again by itself, then with its present session.
/// </summary>
internal sealed class HubGuard(SessionStore sessions, TimeProvider time, ILogger<HubGuard> logger) : BackgroundService, IHubFilter
{
    /// <summary>Looks and not listens: a user can also be disabled by another process, the terminal. Our choice.</summary>
    internal static readonly TimeSpan Every = TimeSpan.FromSeconds(5);

    private readonly ConcurrentDictionary<string, (HubCallerContext Connection, string Key)> _open = new();

    public Task OnConnectedAsync(HubLifetimeContext context, Func<HubLifetimeContext, Task> next)
    {
        if (context.Context.GetHttpContext()?.Request.Cookies[SessionAuthenticationHandler.CookieName] is { } key)
        {
            _open[context.Context.ConnectionId] = (context.Context, key);
        }

        return next(context);
    }

    public Task OnDisconnectedAsync(HubLifetimeContext context, Exception? exception, Func<HubLifetimeContext, Exception?, Task> next)
    {
        _open.TryRemove(context.Context.ConnectionId, out _);
        return next(context, exception);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Every, time);
        while (await timer.WaitForNextTickAsync(stoppingToken)) CloseEnded();
    }

    private void CloseEnded()
    {
        try
        {
            foreach (var session in _open.Values.GroupBy(c => c.Key))
            {
                if (sessions.Find(session.Key) is { } user && RolePermissions.Of(user.Roles).Contains(Permissions.PlantRead)) continue;
                foreach (var (connection, _) in session) connection.Abort();
            }
        }
        catch (DbException exception) // The recovery point. An operator does not lose the plant because of a disk.
        {
            logger.LogWarning(exception, "Access: cannot check the open connections, they stay open");
        }
    }
}
