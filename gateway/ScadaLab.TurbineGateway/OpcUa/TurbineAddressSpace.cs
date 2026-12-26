using Opc.Ua;
using Opc.Ua.Server.Fluent;
using ScadaLab.TurbineGateway.Polling;
// The Web SDK imports Microsoft.AspNetCore.Http implicitly, which has its own StatusCodes (HTTP).
using StatusCodes = Opc.Ua.StatusCodes;

namespace ScadaLab.TurbineGateway.OpcUa;

/// <summary>
/// The gateway's address space: <c>Objects/Turbines/WTG01/ActivePower</c> … one folder per configured turbine,
/// one variable per <see cref="TurbineSignal"/>.
/// </summary>
/// <remarks>
/// Design: anti-corruption layer, seen from the other side — the turbines' protocol stays inside the gateway,
/// clients see only named OPC UA variables with a status and timestamps.
/// </remarks>
internal static class TurbineAddressSpace
{
    /// <summary>Namespace URI owned by the gateway's node manager; clients resolve the namespace index from it.</summary>
    public const string NamespaceUri = "urn:scada-lab:turbine-gateway";

    /// <summary>Adds the turbine folders and their variables.</summary>
    /// <param name="nodes">The fluent node manager builder of the stack.</param>
    /// <param name="options">Validated gateway options; at least one turbine.</param>
    /// <param name="variables">Receives the runtime handle of every variable, for the poller.</param>
    public static void Build(INodeManagerBuilder nodes, GatewayOptions options, TurbineVariables variables)
    {
        ArgumentNullException.ThrowIfNull(nodes);
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(variables);

        var turbines = nodes.AddFolder("Turbines").Node;
        foreach (var turbineId in options.TurbineIds)
        {
            var folder = nodes.AddFolder(turbineId, turbines.NodeId).Node;
            foreach (var signal in TurbineSignal.All)
            {
                BaseVariableState variable = signal.IsCounter
                    ? nodes.AddVariable<ushort>(signal.Name, folder.NodeId).Node
                    : nodes.AddVariable<double>(signal.Name, folder.NodeId).Node;
                variables.Add(turbineId, signal, new VariableWriter(variable, nodes.Context, signal.IsCounter));

                // Until the first poll: no value, and the status says why.
                // [UA Part 4 7.38] 7.38.2: Bad_WaitingForInitialData: "Waiting for the Server to obtain values
                // from the underlying data source." A Bad value carries no data [UA Part 4 7.11].
                variable.StatusCode = StatusCodes.BadWaitingForInitialData;
            }
        }
    }
}
