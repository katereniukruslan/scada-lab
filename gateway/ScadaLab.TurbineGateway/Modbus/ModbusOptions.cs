namespace ScadaLab.TurbineGateway.Modbus;

/// <summary>The <c>Gateway:Modbus</c> section: the turbines polled over Modbus TCP and their register map.</summary>
internal sealed class ModbusOptions
{
    /// <summary>Where the turbine controller keeps its values: the same map for every turbine (docs/modbus-map.md).</summary>
    public RegisterOptions Registers { get; set; } = new();

    public List<ModbusTurbineOptions> Turbines { get; set; } = [];

    public bool IsValid() => Turbines.All(t => t.IsValid());
}

/// <summary>The register map of the turbine controller.</summary>
internal sealed class RegisterOptions
{
    /// <summary>The Unit Identifier the controller answers to.</summary>
    public byte UnitId { get; set; } = 1;

    /// <summary>0-based protocol address of the float32 active power, kW (HR 40001–40002).</summary>
    public ushort ActivePowerAddress { get; set; }

    /// <summary>0-based protocol address of the float32 wind speed, m/s (HR 40003–40004).</summary>
    public ushort WindSpeedAddress { get; set; } = 2;

    /// <summary>0-based protocol address of the uint16 heartbeat (HR 40010).</summary>
    public ushort HeartbeatAddress { get; set; } = 9;

    /// <summary>Word order of every float32: the high word in the lower register (ABCD), ADR-0001.</summary>
    public bool HighWordFirst { get; set; } = true;
}

/// <summary>One turbine controller the gateway polls over Modbus TCP.</summary>
internal sealed class ModbusTurbineOptions
{
    /// <summary>Turbine id, the same as the simulator's (WTG01): it becomes a browse name in the address space.</summary>
    public string Id { get; set; } = "";

    public string Host { get; set; } = "localhost";

    public int Port { get; set; } = 5020;

    public bool IsValid() => !string.IsNullOrWhiteSpace(Host) && Port is > 0 and <= 65535;
}
