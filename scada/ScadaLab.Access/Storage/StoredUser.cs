namespace ScadaLab.Access.Storage;

/// <summary>A user in the file. Disabled, never deleted: old lines of other logs name the id (ADR-0044).</summary>
internal sealed class StoredUser
{
    /// <summary>Set by the database, never used twice.</summary>
    public long Id { get; init; }

    /// <summary>In small letters, unique.</summary>
    public required string Login { get; init; }

    public required string Name { get; set; }

    /// <summary>Of <c>PasswordHasher</c>: the salt and the number of iterations are inside.</summary>
    public required string PasswordHash { get; set; }

    public bool IsDisabled { get; set; }

    public List<StoredUserRole> Roles { get; init; } = [];
}

/// <summary>One role of one user.</summary>
internal sealed class StoredUserRole
{
    public long UserId { get; init; }

    public required Role Role { get; init; }
}
