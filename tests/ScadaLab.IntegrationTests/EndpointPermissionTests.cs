using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Access;
using ScadaLab.Acquisition;
using ScadaLab.History;
using ScadaLab.Operations;
using ScadaLab.PlantStructure;

namespace ScadaLab.IntegrationTests;

/// <summary>
/// Every endpoint and hub of every module asks for a permission (ADR-0044). One that forgets is closed anyway; this test says
/// so before somebody wonders why nobody can use it.
/// </summary>
public sealed class EndpointPermissionTests
{
    // [ACCESS-1]
    [Fact]
    public async Task Every_endpoint_asks_for_a_known_permission_except_the_session()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Services.AddAccess(builder.Configuration).AddAcquisition(builder.Configuration).AddPlantStructure(builder.Configuration)
            .AddOperations(builder.Configuration).AddHistory(builder.Configuration).AddSignalR();
        await using var app = builder.Build();
        app.MapAccess();
        app.MapTelemetry();
        app.MapPlantStructure();
        app.MapHistory();
        app.MapAlarms();
        var policies = app.Services.GetRequiredService<IAuthorizationPolicyProvider>();

        var open = new HashSet<string>();
        var permissions = new Dictionary<string, string>();
        foreach (var endpoint in ((IEndpointRouteBuilder)app).DataSources.SelectMany(s => s.Endpoints).Cast<RouteEndpoint>())
        {
            var route = endpoint.RoutePattern.RawText!;
            if (endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null)
            {
                open.Add(route);
                continue;
            }

            var asked = endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Select(a => a.Policy).ToArray();
            Assert.True(asked.Length > 0, $"{endpoint.DisplayName} asks for no permission.");
            foreach (var permission in asked)
            {
                Assert.True(permission is not null && await policies.GetPolicyAsync(permission) is not null, $"{endpoint.DisplayName}: no permission '{permission}'.");
            }

            permissions[route] = string.Join(" + ", asked);
        }

        Assert.Equal(["/api/v1/session"], open.Select(r => r.TrimEnd('/')));
        Assert.Equal("plant.read", permissions["/api/v1/tags"]);
        Assert.Equal("plant.read", permissions["/hubs/telemetry"]);
        Assert.Equal("plant.read + alarms.acknowledge", permissions["/api/v1/alarms/{id}/acknowledge"]);
    }
}
