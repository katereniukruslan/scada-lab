namespace ScadaLab.Access.Storage;

/// <summary>What happened to users and sessions. Stored by name.</summary>
internal enum AuditEvent
{
    UserAdded,
    UserDisabled,
    LoggedIn,
    LoginFailed,
    LoggedOut,
    Refused,
}

/// <summary>One line of the audit log. A copy, no link to the user: it says what was true then (ADR-0044).</summary>
internal sealed class StoredAuditLine
{
    /// <summary>Set by the database, rising: the order of the lines.</summary>
    public long Id { get; init; }

    public required DateTimeOffset At { get; init; }

    public required AuditEvent Event { get; init; }

    /// <summary>
    /// <c>null</c>: a failed login with a login nobody has. What was typed is not kept, people type passwords there by mistake.
    /// </summary>
    public long? UserId { get; init; }

    public string? UserName { get; init; }

    /// <summary>What was refused, e.g. <c>POST /api/v1/alarms/WTG05.OverPower/acknowledge</c>.</summary>
    public string? Detail { get; init; }
}
