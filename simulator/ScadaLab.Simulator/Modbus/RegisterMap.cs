using FluentModbus;

namespace ScadaLab.Simulator.Modbus;

/// <summary>
/// The simulator's register map, the "firmware" of the device: fixed in code like in a real controller.
/// Source of truth: docs/modbus-map.md. Addresses are 0-based protocol addresses [APP 4.4].
/// </summary>
/// <remarks>
/// Design: symbolic constants. Every address has a name, so the code never contains a bare 9 or 0
/// and the map can be compared with docs/modbus-map.md line by line.
/// </remarks>
internal static class RegisterMap
{
    /// <summary>HR 0–1 (40001–40002): active power, float32, kW, high word first (ABCD).</summary>
    public const ushort ActivePowerKw = 0;

    /// <summary>HR 2–3 (40003–40004): wind speed, float32, m/s, high word first (ABCD).</summary>
    public const ushort WindSpeedMs = 2;

    /// <summary>HR 9 (40010): heartbeat, uint16, +1 every tick, wraps 65535 → 0.</summary>
    public const ushort Heartbeat = 9;

    // Blocks of registers that exist, as [start, start + count). A request must lie inside one block.
    private static readonly (ushort Start, ushort Count)[] Blocks =
    [
        (ActivePowerKw, 4), // power and wind speed are neighbours: one request may read both
        (Heartbeat, 1),
    ];

    /// <summary>
    /// Decides how the device answers a request, before the library touches the register buffer.
    /// Without this check the library would answer zeros from its 65,536-register buffer (ADR-0003, scenario S-04).
    /// </summary>
    public static ModbusExceptionCode Validate(ModbusFunctionCode function, ushort address, ushort quantity)
    {
        // [APP 7] exception 01: the function is not supported by this device. The map is read-only holding registers.
        if (function != ModbusFunctionCode.ReadHoldingRegisters)
        {
            return ModbusExceptionCode.IllegalFunction;
        }

        // [APP 7] exception 02: the address range is not available. A request must not reach past a block,
        // so reading HR 0–9 in one go is rejected: registers 4–8 do not exist. Real devices differ here (to verify).
        foreach (var (start, count) in Blocks)
        {
            if (address >= start && address + quantity <= start + count)
            {
                return ModbusExceptionCode.OK;
            }
        }

        return ModbusExceptionCode.IllegalDataAddress;
    }

    /// <summary>Writes the state into the holding registers of one unit.</summary>
    public static void Write(Span<short> holdingRegisters, float activePowerKw, float windSpeedMs, ushort heartbeat)
    {
        // SetBigEndian puts the most significant byte first across both registers: ABCD (ADR-0001, docs/modbus-map.md).
        holdingRegisters.SetBigEndian(ActivePowerKw, activePowerKw);
        holdingRegisters.SetBigEndian(WindSpeedMs, windSpeedMs);
        holdingRegisters.SetBigEndian(Heartbeat, heartbeat);
    }
}
