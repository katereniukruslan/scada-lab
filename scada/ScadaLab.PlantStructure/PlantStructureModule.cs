using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace ScadaLab.PlantStructure;

/// <summary>The entry point of the plant structure module: the only public way in (ADR-0013, ADR-0039).</summary>
public static class PlantStructureModule
{
    /// <summary>The OpenAPI document, group and frontend domain name: one name for all of them (ADR-0015).</summary>
    public const string DocumentName = "plant-structure";

    /// <summary>
    /// The contract version of the <c>plant-structure</c> document (ADR-0018). Raise it with every contract change and
    /// add an entry to <c>docs/api/plant-structure-changelog.md</c>.
    /// </summary>
    public const string Version = "2.0.0";

    /// <summary>Registers the structure of the <c>PlantStructure</c> section; a wrong one stops the start.</summary>
    public static IServiceCollection AddPlantStructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<PlantStructureOptions>()
            .Bind(configuration.GetSection(PlantStructureOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<PlantStructureOptions>, PlantStructureOptionsValidator>();
        services.AddSingleton(sp => PlantStructureResponse.From(sp.GetRequiredService<IOptions<PlantStructureOptions>>().Value));
        services.AddSingleton(sp => TurbinePowerCurves.From(sp.GetRequiredService<IOptions<PlantStructureOptions>>().Value));
        return services;
    }

    /// <summary>Maps <c>GET /api/v1/plant-structure</c>, in the <c>plant-structure</c> document.</summary>
    public static IEndpointRouteBuilder MapPlantStructure(this IEndpointRouteBuilder endpoints)
    {
        ArgumentNullException.ThrowIfNull(endpoints);

        endpoints.MapGroup("/api/v1")
            .WithGroupName(DocumentName)
            .WithTags("PlantStructure")
            .RequireAuthorization("plant.read") // ADR-0044
            .MapGet("/plant-structure", (PlantStructureResponse structure) => TypedResults.Ok(structure))
            .WithName("GetPlantStructure")
            .WithSummary("The turbines of the plant and how they are connected. Does not change while the server runs.");

        return endpoints;
    }
}
