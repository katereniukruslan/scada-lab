using Opc.Ua;
using Opc.Ua.Server.Hosting;
using ScadaLab.TurbineGateway.Modbus;
using ScadaLab.TurbineGateway.OpcUa;
using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway;

/// <summary>Builds the gateway process; apart from Program.cs so that a test can start the real thing.</summary>
internal static class GatewayHost
{
    /// <param name="args">Command line; overrides appsettings.json.</param>
    /// <exception cref="InvalidOperationException">The settings are not valid.</exception>
    public static IHost Build(string[] args)
    {
        // Design: composition root — the one place that wires the OPC UA stack, the options and the address space.
        // The OPC UA server is registered the way the stack's samples do it for 2.0 (samples/FluentApi in [UA .NET Std]).
        var builder = Host.CreateApplicationBuilder(args);

        // The address space is built from the turbine list, so the list is read and checked here, before the server starts:
        // a wrong list stops the process instead of publishing a broken address space.
        var gateway = builder.Configuration.GetSection(GatewayOptions.SectionName).Get<GatewayOptions>() ?? new GatewayOptions();
        if (!gateway.IsValid())
        {
            throw new InvalidOperationException(
                "Gateway has an invalid value: Port 1-65535, a Host, PollPeriod and RequestTimeout above 0, at least one turbine, "
                + "in Gateway:Modbus:Turbines, each with a unique Id of 1-32 letters, digits or '-', a Host and a Port 1-65535.");
        }

        // The poller reads the same options through IOptions; the address space and the poller share the variable handles.
        builder.Services.AddOptions<GatewayOptions>().Bind(builder.Configuration.GetSection(GatewayOptions.SectionName));
        var variables = new TurbineVariables();
        builder.Services.AddSingleton(variables);
        builder.Services.AddSingleton(TimeProvider.System);

        // Each turbine protocol registers its own readers; the rest of the gateway sees only ITurbineReader.
        builder.Services.AddModbusTurbines(gateway);

        const string applicationName = "ScadaLab.TurbineGateway";
        builder.Services
            .AddOpcUa()
            .AddServer(o =>
            {
                o.ApplicationName = applicationName;
                o.ApplicationUri = $"urn:{gateway.Host}:scada-lab:turbine-gateway";
                o.ProductUri = "urn:scada-lab:turbine-gateway";
                o.SubjectName = $"CN={applicationName}, DC={gateway.Host}";
                // The application certificate and the trust lists live outside the repository (created on first start).
                // Create: without it the path is empty while the folder does not exist, as in a fresh container.
                o.PkiRoot = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData, Environment.SpecialFolderOption.Create),
                    "scada-lab", "turbine-gateway", "pki");

                // Lab only (a simplification, ADR-0034): any client certificate is trusted, security mode None is offered
                // next to SignAndEncrypt so tshark can read the messages, anonymous clients may read but not write.
                o.AutoAcceptUntrustedCertificates = true;
                o.IncludeUnsecurePolicyNone = true;
                o.IncludeSignAndEncryptPolicies = true;
                o.IncludeEccPolicies = false;
                o.AnonymousAccess = AnonymousAccess.ReadOnly;
                o.UserTokenPolicies.Add(new OpcUaUserTokenPolicy { TokenType = UserTokenType.Anonymous });
                o.EndpointUrls.Add($"opc.tcp://{gateway.Host}:{gateway.Port}");
            })
            .AddDefaultIdentityAuthenticators(o =>
            {
                o.EnableAnonymous = true;
                o.EnableUserNamePassword = false;
                o.EnableX509 = false;
                o.EnableJwt = false;
            })
            // NodeIds are the stack's default: numeric, derived from the browse path, stable across restarts
            // (docs/NodeIdAssignment.md in [UA .NET Std]). Clients find a variable by its browse path, not by a NodeId.
            .AddNodeManager(TurbineAddressSpace.NamespaceUri, nodes => TurbineAddressSpace.Build(nodes, gateway, variables));

        // Registered after the OPC UA server: hosted services start in order, so the server is up before the first poll.
        builder.Services.AddHostedService<TurbinePoller>();

        return builder.Build();
    }
}
