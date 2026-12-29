using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace ScadaLab.StationLayout;

/// <summary>The entry point of the station layout module: the only public way in (ADR-0013, ADR-0039).</summary>
public static class StationLayoutModule
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "station-layout";

    /// <summary>
    /// The contract version of the <c>station-layout</c> document (ADR-0018). Raise it with every contract change and
    /// add an entry to <c>docs/api/station-layout-changelog.md</c>.
    /// </summary>
    public const string Version = "1.1.0";

    /// <summary>Registers the layout of the <c>StationLayout</c> section; a wrong one stops the start.</summary>
    public static IServiceCollection AddStationLayout(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<StationLayoutOptions>()
            .Bind(configuration.GetSection(StationLayoutOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<StationLayoutOptions>, StationLayoutOptionsValidator>();
        services.AddSingleton(sp => StationLayoutResponse.From(sp.GetRequiredService<IOptions<StationLayoutOptions>>().Value));
        services.AddSingleton(sp => TurbinePowerCurves.From(sp.GetRequiredService<IOptions<StationLayoutOptions>>().Value));
        return services;
    }

    /// <summary>Maps <c>GET /api/v1/station-layout</c>, in the <c>station-layout</c> document.</summary>
    public static IEndpointRouteBuilder MapStationLayout(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        endpoints.MapGroup("/api/v1")
            .WithGroupName(DocumentName)
            .WithTags("StationLayout")
            .RequireAuthorization("plant.read") // ADR-0044
            .MapGet("/station-layout", (StationLayoutResponse layout) => TypedResults.Ok(layout))
            .WithName("GetStationLayout")
            .WithSummary("The turbines of the station and how they are connected. Does not change while the server runs.");

        return endpoints;
    }
}
