using Opc.Ua;
using Opc.Ua.Client;
using Opc.Ua.Client.Discovery;

namespace ScadaLab.Acquisition.OpcUa;

/// <summary>Opens OPC UA sessions to servers named by URL at run time, one per configured server.</summary>
/// <remarks>
/// The stack's cached session delegate serves one fixed endpoint; for several servers its documentation points to
/// <see cref="IManagedSessionFactory"/> (docs/DependencyInjection.md, "Client feature", in [UA .NET Std]).
/// </remarks>
internal sealed class OpcUaSessions(IManagedSessionFactory sessions, OpcUaClientOptions options, ITelemetryContext telemetry)
{
    // AddClient does not register a discovery service (seen in our probe), so the stack's default one is created here.
    private readonly OpcUaDiscoveryService _discovery = new(options, telemetry);

    /// <summary>Asks the server for its endpoints (GetEndpoints) and opens a session on the one without security.</summary>
    /// <exception cref="InvalidOperationException">The server offers no endpoint with security mode None.</exception>
    public async Task<ManagedSession> ConnectAsync(string url, CancellationToken cancellationToken)
    {
        var endpoints = await _discovery.GetEndpointsAsync(url, default, cancellationToken);

        // Lab only: security mode None, so tshark can read the messages (concept, simplifications; ADR-0034).
        EndpointDescription? unsecured = null;
        foreach (var endpoint in endpoints)
        {
            if (endpoint.SecurityMode == MessageSecurityMode.None)
            {
                unsecured = endpoint;
            }
        }

        if (unsecured is null)
        {
            throw new InvalidOperationException($"{url} offers no endpoint with security mode None.");
        }

        return await sessions.ConnectAsync(
            new ConfiguredEndpoint(null, unsecured, EndpointConfiguration.Create()), cancellationToken);
    }
}
