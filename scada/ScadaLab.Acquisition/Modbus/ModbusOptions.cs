namespace ScadaLab.Acquisition.Modbus;

/// <summary>The <c>Acquisition:Modbus</c> section: Modbus TCP devices and the tags read from them.</summary>
internal sealed class ModbusOptions
{
    public List<ModbusDeviceOptions> Devices { get; set; } = [];
}

/// <summary>One Modbus TCP device and the tags read from it.</summary>
internal sealed class ModbusDeviceOptions
{
    public string Name { get; set; } = "";

    /// <summary>Host name or IP address; a host name is resolved on every connect (e.g. a compose service name).</summary>
    public string Host { get; set; } = "";

    public int Port { get; set; } = 502;

    /// <summary>The Unit Identifier the device answers to (scenario S-06).</summary>
    public byte UnitId { get; set; } = 1;

    public TimeSpan PollPeriod { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>How long to wait for a connection or an answer. The library waits forever by default.</summary>
    public TimeSpan RequestTimeout { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>Protocol address (0-based) of the uint16 heartbeat register, or none.</summary>
    public ushort? HeartbeatAddress { get; set; }

    public List<ModbusPointBinding> Tags { get; set; } = [];
}

/// <summary>
/// A Modbus point binding: which tag is read from which register, as which type, in which word order
/// (ubiquitous language: "Point binding").
/// </summary>
internal sealed class ModbusPointBinding
{
    public string Name { get; set; } = "";

    public string Unit { get; set; } = "";

    /// <summary>Protocol address (0-based) of the first register [APP 4.4].</summary>
    public ushort Address { get; set; }

    public PointType Type { get; set; } = PointType.Float32;

    public WordOrder WordOrder { get; set; } = WordOrder.HighWordFirst;
}

/// <summary>Data types a Modbus point can have. Stage 0 needs only float32.</summary>
internal enum PointType
{
    Float32,
}
