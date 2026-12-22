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

        // One reader per configured Modbus device. The container owns them and disposes their connections on shutdown.
        var modbusDevices = configuration
            .GetSection($"{AcquisitionOptions.SectionName}:{nameof(AcquisitionOptions.Modbus)}:{nameof(ModbusOptions.Devices)}")
            .GetChildren()
            .Count();
        for (var i = 0; i < modbusDevices; i++)
        {
            var index = i;
            services.AddSingleton<IDeviceReader>(sp =>
                new ModbusDeviceReader(sp.GetRequiredService<IOptions<AcquisitionOptions>>().Value.Modbus.Devices[index]));
        }

        // One reader per configured OPC UA server (ADR-0034): a server is one device with many tags.
        var opcUaServers = configuration
            .GetSection($"{AcquisitionOptions.SectionName}:{nameof(AcquisitionOptions.OpcUa)}:{nameof(OpcUaOptions.Servers)}")
            .GetChildren()
            .Count();
        OpcUaRegistration.AddOpcUaServers(services, opcUaServers,
            sp => sp.GetRequiredService<IOptions<AcquisitionOptions>>().Value.OpcUa.Servers);

        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<TagStore>();
        // The same instance behind the public port, like useExisting in Angular: polling writes, adapters read.
        services.AddSingleton<ITagValues>(sp => sp.GetRequiredService<TagStore>());
        services.AddHostedService<PollingWorker>();
        services.AddHostedService<TelemetryBroadcaster>();
        return services;
    }
}
