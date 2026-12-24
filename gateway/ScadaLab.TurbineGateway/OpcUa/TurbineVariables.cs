using System.Collections.Concurrent;
using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway.OpcUa;

/// <summary>
/// The writers of the turbine variables: the address space fills it while the server starts,
/// the poller writes through it afterwards.
/// </summary>
internal sealed class TurbineVariables
{
    private readonly ConcurrentDictionary<(string TurbineId, string Signal), VariableWriter> _writers = new();

    public void Add(string turbineId, TurbineSignal signal, VariableWriter writer) => _writers[(turbineId, signal.Name)] = writer;

    /// <summary>The writer of one signal of a turbine; false until the server has built its address space.</summary>
    public bool TryGet(string turbineId, TurbineSignal signal, out VariableWriter writer) =>
        _writers.TryGetValue((turbineId, signal.Name), out writer!);
}
