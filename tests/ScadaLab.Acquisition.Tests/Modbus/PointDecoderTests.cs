using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Tests.Modbus;

// The adapter boundary: Modbus results become protocol-neutral outcomes (architecture rule 1).
public class PointDecoderTests
{
    private static readonly ModbusPointBinding Power = new() { Name = "WTG01.ActivePower", Unit = "kW", Address = 0 };

    [Fact]
    public void Registers_are_decoded_with_the_configured_word_order()
    {
        var outcome = PointDecoder.ToOutcome(new RegisterRead.Registers([0x4480, 0x4E90]), Power);

        Assert.Equal(new ReadOutcome.Read(1026.455078125), outcome);
    }

    [Fact]
    public void Wrong_word_order_still_gives_a_number_that_quality_cannot_catch()
    {
        var swapped = new ModbusPointBinding { Name = Power.Name, Unit = Power.Unit, WordOrder = WordOrder.LowWordFirst };

        var outcome = PointDecoder.ToOutcome(new RegisterRead.Registers([0x4480, 0x4E90]), swapped);

        Assert.Equal(new ReadOutcome.Read(1210204160), outcome);   // scenario S-05
    }

    [Fact]
    public void No_answer_is_a_communication_failure()
    {
        Assert.IsType<ReadOutcome.CommFailed>(PointDecoder.ToOutcome(new RegisterRead.NoAnswer("timeout"), Power));
    }

    [Fact]
    public void An_exception_response_is_a_rejection()
    {
        Assert.IsType<ReadOutcome.Rejected>(PointDecoder.ToOutcome(new RegisterRead.Exception(2), Power));
    }

    [Fact]
    public void A_wrong_number_of_registers_is_a_bug_not_a_value()
    {
        Assert.Throws<ArgumentException>(() => PointDecoder.ToOutcome(new RegisterRead.Registers([0x4561]), Power));
    }

    [Fact]
    public void Float32_takes_two_registers()
    {
        Assert.Equal(2, PointDecoder.RegisterCount(PointType.Float32));
    }
}
