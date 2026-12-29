using Microsoft.AspNetCore.Authorization;

namespace ScadaLab.Access.Sessions;

/// <summary>A policy for each permission, under the name of the permission: <c>RequireAuthorization("plant.read")</c>.</summary>
/// <remarks>Design: fail closed — an endpoint that names no permission is forbidden to everybody, not open to everybody (ADR-0044).</remarks>
internal static class PermissionPolicies
{
    public static void Configure(AuthorizationOptions options)
    {
        foreach (var permission in Permissions.All)
        {
            options.AddPolicy(permission, policy => policy.RequireClaim(SessionAuthenticationHandler.PermissionClaim, permission));
        }

        options.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAssertion(_ => false).Build();
    }
}
