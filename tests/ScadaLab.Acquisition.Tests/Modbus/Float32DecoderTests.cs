using ScadaLab.Acquisition.Modbus;

namespace ScadaLab.Acquisition.Tests.Modbus;

// Examples agreed before the code (docs/plan/process.md, step 2); reference bits checked with an IEEE 754 calculation.
public class Float32DecoderTests
{
    [Theory]
    // 1. Rated turbine power, ABCD, as the simulator sends it.
    [InlineData((ushort)0x4561, (ushort)0x0000, WordOrder.HighWordFirst, 3600.0f)]
    // 2. The same number from a CDAB device.
    [InlineData((ushort)0x0000, (ushort)0x4561, WordOrder.LowWordFirst, 3600.0f)]
    // 3. The bytes from our Wireshark capture at 8 m/s: the model's 1026.4550264… rounded to the nearest float32.
    [InlineData((ushort)0x4480, (ushort)0x4E90, WordOrder.HighWordFirst, 1026.455078125f)]
    // 4. Wrong word order: no error, a meaningless number (scenario S-05).
    [InlineData((ushort)0x4480, (ushort)0x4E90, WordOrder.LowWordFirst, 1210204160f)]
    // 5. Zero is the same in both orders, so a word order mistake cannot be seen at zero.
    [InlineData((ushort)0x0000, (ushort)0x0000, WordOrder.HighWordFirst, 0f)]
    [InlineData((ushort)0x0000, (ushort)0x0000, WordOrder.LowWordFirst, 0f)]
    // 6. The sign is the top bit of the high word.
    [InlineData((ushort)0xBFC0, (ushort)0x0000, WordOrder.HighWordFirst, -1.5f)]
    // 8. Positive infinity.
    [InlineData((ushort)0x7F80, (ushort)0x0000, WordOrder.HighWordFirst, float.PositiveInfinity)]
    internal void Decodes_reference_values(ushort first, ushort second, WordOrder order, float expected)
    {
        Assert.Equal(expected, Float32Decoder.Decode(first, second, order));
    }

    [Fact]
    public void Passes_NaN_through_unchanged()
    {
        // 7. Deciding whether NaN is trusted is a quality rule, not the decoder's job (ADR-0002).
        Assert.True(float.IsNaN(Float32Decoder.Decode(0x7FC0, 0x0000, WordOrder.HighWordFirst)));
    }

    [Fact]
    public void Keeps_the_sign_of_negative_zero()
    {
        // 9. -0.0 equals 0.0, so only the sign bit tells them apart.
        var value = Float32Decoder.Decode(0x8000, 0x0000, WordOrder.HighWordFirst);

        Assert.Equal(0f, value);
        Assert.True(float.IsNegative(value));
    }

    [Fact]
    public void Rejects_an_undefined_word_order()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Float32Decoder.Decode(0x4561, 0x0000, (WordOrder)42));
    }
}
