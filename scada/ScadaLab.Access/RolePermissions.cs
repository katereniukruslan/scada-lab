namespace ScadaLab.Access;

/// <summary>Which role may do what: the table of ADR-0044, and the only place that knows it.</summary>
/// <remarks>Design: least privilege — what is not listed is not allowed, and no role inherits from another.</remarks>
internal static class RolePermissions
{
    /// <summary>The permissions of all the roles together; none for a user without a role.</summary>
    public static IReadOnlySet<string> Of(IEnumerable<Role> roles)
    {
        ArgumentNullException.ThrowIfNull(roles);

        return roles.SelectMany(Of).ToHashSet(StringComparer.Ordinal);
    }

    private static string[] Of(Role role) => role switch
    {
        Role.Viewer => [Permissions.PlantRead],
        Role.Operator => [Permissions.PlantRead, Permissions.AlarmsAcknowledge],
        Role.Engineer => [Permissions.PlantRead],
        _ => [],
    };
}
