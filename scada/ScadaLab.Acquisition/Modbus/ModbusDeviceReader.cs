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
    private readonly Dictionary<string, ModbusPointBinding> _bindings;

    public ModbusDeviceReader(ModbusDeviceOptions device)
    {
        _device = device;
        _connection = new ModbusDeviceConnection(device);
        _bindings = device.Tags.ToDictionary(t => t.Name, StringComparer.Ordinal);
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

    public async Task<ReadOutcome> ReadAsync(TagDefinition tag, CancellationToken cancellationToken)
    {
        var binding = _bindings[tag.Name];
        var read = await _connection.ReadHoldingRegistersAsync(
            binding.Address, PointDecoder.RegisterCount(binding.Type), cancellationToken);
        return PointDecoder.ToOutcome(read, binding);
    }

    public void Dispose() => _connection.Dispose();
}
