using FluentModbus;
using ScadaLab.Simulator.Modbus;

namespace ScadaLab.Simulator.Tests;

public class RegisterMapTests
{
    [Theory]
    [InlineData(0, 2)] // active power, both registers
    [InlineData(0, 1)] // high word of active power only
    [InlineData(1, 1)] // low word of active power only
    [InlineData(2, 2)] // wind speed
    [InlineData(0, 4)] // power and wind speed in one request
    [InlineData(9, 1)] // heartbeat
    public void Reading_registers_that_exist_is_allowed(ushort address, ushort quantity)
    {
        Assert.Equal(ModbusExceptionCode.OK, RegisterMap.Validate(ModbusFunctionCode.ReadHoldingRegisters, address, quantity));
    }

    [Theory]
    [InlineData(4, 1)]   // a gap between wind speed and heartbeat
    [InlineData(0, 10)]  // power and heartbeat in one request: crosses the gap 4–8
    [InlineData(3, 2)]   // runs past the end of the wind speed
    [InlineData(9, 2)]   // runs past the heartbeat
    [InlineData(100, 2)] // scenario S-04: an address from a wrong configuration
    public void Reading_registers_that_do_not_exist_gives_exception_02_instead_of_zeros(ushort address, ushort quantity)
    {
        Assert.Equal(ModbusExceptionCode.IllegalDataAddress, RegisterMap.Validate(ModbusFunctionCode.ReadHoldingRegisters, address, quantity));
    }

    [Theory]
    [InlineData(ModbusFunctionCode.ReadInputRegisters)]
    [InlineData(ModbusFunctionCode.WriteSingleRegister)]
    [InlineData(ModbusFunctionCode.WriteMultipleRegisters)]
    public void Other_functions_give_exception_01(ModbusFunctionCode function)
    {
        Assert.Equal(ModbusExceptionCode.IllegalFunction, RegisterMap.Validate(function, 0, 1));
    }

    [Fact]
    public void Values_are_written_high_word_first_like_on_the_wire()
    {
        var registers = new short[10];

        RegisterMap.Write(registers, activePowerKw: 3600f, windSpeedMs: 12.5f, heartbeat: 0x1234);

        // 3600.0f = 0x45610000 → ABCD: register 0 carries bytes 45 61, register 1 carries 00 00 (docs/modbus-map.md).
        var bytes = System.Runtime.InteropServices.MemoryMarshal.AsBytes(registers.AsSpan());
        Assert.Equal(new byte[] { 0x45, 0x61, 0x00, 0x00 }, bytes[..4].ToArray());
        // 12.5f = 0x41480000, registers 2 and 3.
        Assert.Equal(new byte[] { 0x41, 0x48, 0x00, 0x00 }, bytes[4..8].ToArray());
        // Heartbeat in register 9, big-endian like every register [APP 4.2].
        Assert.Equal(new byte[] { 0x12, 0x34 }, bytes[18..20].ToArray());
    }
}
