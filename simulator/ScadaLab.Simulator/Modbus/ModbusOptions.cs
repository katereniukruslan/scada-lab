namespace ScadaLab.Simulator.Modbus;

/// <summary>Modbus TCP server settings, section <c>Simulator:Modbus</c> in appsettings.json.</summary>
internal sealed class ModbusOptions
{
    public const string SectionName = "Simulator:Modbus";

    /// <summary>
    /// TCP port. 502 is the registered Modbus port [TCP 3.1]; inside the dev container we use 5020,
    /// because ports below 1024 need root (docs/modbus-map.md).
    /// </summary>
    public int Port { get; set; } = 5020;

    /// <summary>The Unit Identifier the device answers to; other values get no answer (ADR-0003, scenario S-06).</summary>
    public byte UnitId { get; set; } = 1;

    public bool IsValid() => Port is > 0 and <= 65535;
}
