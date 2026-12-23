using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway.Modbus;

/// <summary>Registers one reader per turbine of the <c>Gateway:Modbus</c> section.</summary>
internal static class ModbusRegistration
{
    /// <param name="services">The host's services.</param>
    /// <param name="gateway">Validated gateway options.</param>
    public static void AddModbusTurbines(this IServiceCollection services, GatewayOptions gateway)
    {
        foreach (var turbine in gateway.Modbus.Turbines)
        {
            // The container owns the readers and disposes their connections on shutdown.
            services.AddSingleton<ITurbineReader>(sp => new TurbineModbusReader(
                turbine, gateway.Modbus.Registers, gateway.RequestTimeout, sp.GetRequiredService<TimeProvider>()));
        }
    }
}
