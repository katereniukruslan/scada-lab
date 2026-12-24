using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// A Modbus TCP device behind the protocol-neutral <see cref="IDeviceReader"/> port: tag names in,
/// <see cref="ReadOutcome"/> out; registers, addresses and word order stay inside the adapter.
/// </summary>
internal sealed class ModbusDeviceReader : IDeviceReader
{
    private readonly ModbusDeviceOptions _device;
    private readonly ModbusDeviceConnection _connection;
    private readonly IReadOnlyList<RegisterBlock> _blocks;

    public ModbusDeviceReader(ModbusDeviceOptions device)
    {
        _device = device;
        _connection = new ModbusDeviceConnection(device);
        _blocks = RegisterBlock.Plan(device.Tags);
        Tags = device.Tags.Select(t => new TagDefinition(t.Name, t.Unit)).ToList();
    }

    public string Name => _device.Name;

    public string Endpoint => $"Modbus TCP {_device.Host}:{_device.Port}, unit {_device.UnitId}";

    public TimeSpan PollPeriod => _device.PollPeriod;

    public IReadOnlyList<TagDefinition> Tags { get; }

    public async Task<HeartbeatReading> ReadHeartbeatAsync(CancellationToken cancellationToken)
    {
        if (_device.HeartbeatAddress is not ushort address)
        {
            return new HeartbeatReading.NotConfigured();
        }

        return await _connection.ReadHoldingRegistersAsync(address, 1, cancellationToken) switch
        {
            RegisterRead.Registers { Values: [var counter] } => new HeartbeatReading.Value(counter),
            RegisterRead.NoAnswer => new HeartbeatReading.NoAnswer(),
            _ => new HeartbeatReading.Rejected(),
        };
    }

    /// <summary>One request per block of neighbouring registers (ADR-0038).</summary>
    public async Task<IReadOnlyDictionary<string, ReadOutcome>> ReadTagsAsync(CancellationToken cancellationToken)
    {
        var outcomes = new Dictionary<string, ReadOutcome>(StringComparer.Ordinal);
        foreach (var block in _blocks)
        {
            if (!await ReadBlockAsync(block, outcomes, cancellationToken))
            {
                // One wrong address rejects the whole request: ask for each point, so that only the wrong one is Bad.
                foreach (var point in block.Points)
                {
                    await ReadBlockAsync(RegisterBlock.Of(point), outcomes, cancellationToken);
                }
            }
        }

        return outcomes;
    }

    /// <returns><c>false</c> if the device rejected a request for several points: it does not say which one is wrong.</returns>
    private async Task<bool> ReadBlockAsync(
        RegisterBlock block, Dictionary<string, ReadOutcome> outcomes, CancellationToken cancellationToken)
    {
        var read = await _connection.ReadHoldingRegistersAsync(block.Address, block.Count, cancellationToken);
        if (read is RegisterRead.Exception && block.Points.Count > 1)
        {
            return false;
        }

        foreach (var point in block.Points)
        {
            outcomes[point.Name] = ReadOutcome.Of(() => PointDecoder.ToOutcome(block.Slice(read, point), point));
        }

        return true;
    }

    public void Dispose() => _connection.Dispose();
}
