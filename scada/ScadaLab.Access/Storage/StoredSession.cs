namespace ScadaLab.Access.Storage;

/// <summary>Somebody is logged in. It has no end of its own: an operator is never thrown out (ADR-0044).</summary>
internal sealed class StoredSession
{
    /// <summary>SHA-256 of the key in the cookie: who reads the file cannot take over a session.</summary>
    public required string KeyHash { get; init; }

    public required long UserId { get; init; }

    public required DateTimeOffset StartedAt { get; init; }
}
