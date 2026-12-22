using System.Collections.Concurrent;

namespace ScadaLab.TurbineGateway.OpcUa;

/// <summary>
/// The writers of the turbine variables: the address space fills it while the server starts,
/// the poller writes through it afterwards.
/// </summary>
internal sealed class TurbineVariables
{
    private readonly ConcurrentDictionary<string, VariableWriter> _activePower = new(StringComparer.Ordinal);

    public void AddActivePower(string turbineId, VariableWriter writer) => _activePower[turbineId] = writer;

    /// <summary>The writer of a turbine's active power; false until the server has built its address space.</summary>
    public bool TryGetActivePower(string turbineId, out VariableWriter writer) =>
        _activePower.TryGetValue(turbineId, out writer!);
}
