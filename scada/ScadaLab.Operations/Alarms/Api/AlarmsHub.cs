using Microsoft.AspNetCore.SignalR;

namespace ScadaLab.Operations.Alarms.Api;

/// <summary>
/// The hub at <c>/hubs/alarms</c>: every client gets the whole list after each change, and word of new lines in the log (ADR-0043). Nothing to subscribe to.
/// </summary>
/// <remarks>
/// A contract of its own, described in <c>docs/api/alarms-hub-changelog.md</c> (ADR-0018). It does not send the list to a new
/// connection: the client asks <c>GET /api/v1/alarms</c> after it is connected, the order of ADR-0006.
/// </remarks>
public sealed class AlarmsHub : Hub<IAlarmsClient>
{
    public const string Route = "/hubs/alarms";

    /// <summary>The version of this hub only (ADR-0018). Raise it with every change of a message and add an entry to the changelog.</summary>
    public const string Version = "1.1.0";
}

/// <summary>The messages a client of <see cref="AlarmsHub"/> receives.</summary>
public interface IAlarmsClient
{
    /// <summary>The list has changed; this is all of it.</summary>
    Task AlarmsChanged(AlarmListResponse list);

    /// <summary>There are new lines in the log, to be read with <c>GET /api/v1/alarms/log</c>.</summary>
    Task AlarmLogWritten();
}
