using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Operations.ExpectedPower;

namespace ScadaLab.Operations;

/// <summary>The entry point of the operations module: the only public way in (ADR-0013, ADR-0040).</summary>
public static class OperationsModule
{
    /// <summary>
    /// Registers the calculated tags of the turbines, configured in the <c>Operations</c> section. The host must have added
    /// the acquisition and the station layout modules.
    /// </summary>
    public static IServiceCollection AddOperations(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<ExpectedPowerOptions>()
            .Bind(configuration.GetSection(ExpectedPowerOptions.SectionName))
            .Validate(o => o.IsValid, $"{ExpectedPowerOptions.SectionName}: AllowedShortfallPercent must be above 0 and below 100.")
            .ValidateOnStart();
        services.AddHostedService<TurbinePowerWorker>();
        return services;
    }
}
