namespace ScadaLab.Access.Tests;

/// <summary>The table of ADR-0044; examples R1–R3 of docs/plan/stage-1.md.</summary>
public sealed class RolePermissionsTests
{
    [Fact]
    public void R1_without_a_role_nothing_is_allowed() => Assert.Empty(RolePermissions.Of([]));

    [Fact]
    public void R2_every_role_has_exactly_its_column()
    {
        AssertHas([Role.Viewer], "plant.read");
        AssertHas([Role.Operator], "plant.read", "alarms.acknowledge");
        AssertHas([Role.Engineer], "plant.read");
    }

    [Fact]
    public void R3_several_roles_add_up() => AssertHas([Role.Engineer, Role.Operator], "plant.read", "alarms.acknowledge");

    [Fact]
    public void A_role_outside_the_table_has_nothing() => Assert.Empty(RolePermissions.Of([(Role)99]));

    private static void AssertHas(Role[] roles, params string[] expected) =>
        Assert.Equal(expected.Order(), RolePermissions.Of(roles).Order());
}
