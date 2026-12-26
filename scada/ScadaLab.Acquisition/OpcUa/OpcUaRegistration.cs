using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Opc.Ua.Client;
using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.OpcUa;

/// <summary>Registers the OPC UA client and one reader per configured server.</summary>
/// <remarks>Here, not in the composition root, so that only this folder knows the OPC UA stack (ADR-0013).</remarks>
internal static class OpcUaRegistration
{
    /// <param name="services">The module's services.</param>
    /// <param name="count">How many servers are configured; none registers nothing, not even the OPC UA client.</param>
    /// <param name="servers">Reads the configured servers once the options are bound.</param>
    public static void AddOpcUaServers(
        IServiceCollection services, int count, Func<IServiceProvider, IReadOnlyList<OpcUaServerOptions>> servers)
    {
        if (count == 0)
        {
            return;
        }

        const string applicationName = "ScadaLab.Scada";
        services.AddOpcUa().AddClient(o =>
        {
            o.ApplicationName = applicationName;
            o.ApplicationUri = "urn:localhost:scada-lab:scada";
            o.ProductUri = "urn:scada-lab:scada";
            // The client certificate and the trust lists live outside the repository (created on first connect).
            // Create: without it the path is empty while the folder does not exist, as in a fresh container.
            o.PkiRoot = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.Create),
                "scada-lab", "scada", "pki");
            // Lab only (a simplification, ADR-0034): any server certificate is trusted.
            o.AutoAcceptUntrustedCertificates = true;
        });
        services.AddSingleton<OpcUaSessions>();

        for (var i = 0; i < count; i++)
        {
            var index = i;
            services.AddSingleton<IDeviceReader>(sp =>
            {
                var server = servers(sp)[index];
                return new OpcUaServerReader(server, sp.GetRequiredService<OpcUaSessions>(),
                    sp.GetRequiredService<ILoggerFactory>().CreateLogger($"ScadaLab.Acquisition.{server.Name}"));
            });
        }
    }
}
