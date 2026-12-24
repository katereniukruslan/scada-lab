using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition.Api;
using ScadaLab.Acquisition.Configuration;
using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.OpcUa;
using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition;

/// <summary>The entry point of the acquisition module: the only public way in (ADR-0013).</summary>
/// <remarks>
/// Design: the module's composition root. The only place that knows both polling and the protocol adapters
/// and plugs one into the other through the <see cref="IDeviceReader"/> port.
/// </remarks>
public static class AcquisitionServiceCollectionExtensions
{
    /// <summary>
    /// Registers polling of the devices configured in the <c>Acquisition</c> section and the broadcasting of tag changes
    /// to <see cref="TelemetryHub"/>. The host must call <c>AddSignalR()</c> as well.
    /// </summary>
    public static IServiceCollection AddAcquisition(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<AcquisitionOptions>()
            .Bind(configuration.GetSection(AcquisitionOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<AcquisitionOptions>, AcquisitionOptionsValidator>();
        services.AddSingleton(sp => sp.GetRequiredService<IOptions<AcquisitionOptions>>().Value.Quality);

        // Each protocol registers its own readers. A new polled protocol is a folder, a subsection and a line here.
        ModbusRegistration.AddModbusDevices(services,
            Count(configuration, nameof(AcquisitionOptions.Modbus), nameof(ModbusOptions.Devices)),
            sp => Options(sp).Modbus.Devices);
        OpcUaRegistration.AddOpcUaServers(services, // a server is one device with many tags (ADR-0034)
            Count(configuration, nameof(AcquisitionOptions.OpcUa), nameof(OpcUaOptions.Servers)),
            sp => Options(sp).OpcUa.Servers);

        services.AddSingleton(sp => AcquiredDevices.From(
            Options(sp).Modbus.Devices.SelectMany(d => d.Tags).Select(t => t.Name)
                .Concat(Options(sp).OpcUa.Servers.SelectMany(s => s.Tags).Select(t => t.Name))));

        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<TagStore>();
        // The same instance behind the public port, like useExisting in Angular: polling writes, adapters read.
        services.AddSingleton<ITagValues>(sp => sp.GetRequiredService<TagStore>());
        services.AddSingleton<ICalculatedTags>(sp => sp.GetRequiredService<TagStore>());
        services.AddHostedService<PollingWorker>();
        services.AddHostedService<TelemetryBroadcaster>();
        return services;
    }

    // How many readers to register must be known before the options are bound.
    private static int Count(IConfiguration configuration, string protocol, string list) =>
        configuration.GetSection($"{AcquisitionOptions.SectionName}:{protocol}:{list}").GetChildren().Count();

    private static AcquisitionOptions Options(IServiceProvider services) =>
        services.GetRequiredService<IOptions<AcquisitionOptions>>().Value;
}
