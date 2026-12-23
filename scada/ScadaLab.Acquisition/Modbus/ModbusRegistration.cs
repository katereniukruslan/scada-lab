using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.Modbus;

/// <summary>Registers one reader per configured Modbus device.</summary>
/// <remarks>Here, not in the composition root, so that an adapter is one folder plus one registration line (ADR-0013).</remarks>
internal static class ModbusRegistration
{
    /// <param name="services">The module's services.</param>
    /// <param name="count">How many devices are configured.</param>
    /// <param name="devices">Reads the configured devices once the options are bound.</param>
    public static void AddModbusDevices(
        IServiceCollection services, int count, Func<IServiceProvider, IReadOnlyList<ModbusDeviceOptions>> devices)
    {
        for (var i = 0; i < count; i++)
        {
            var index = i;
            // The container owns the readers and disposes their connections on shutdown.
            services.AddSingleton<IDeviceReader>(sp => new ModbusDeviceReader(devices(sp)[index]));
        }
    }
}
