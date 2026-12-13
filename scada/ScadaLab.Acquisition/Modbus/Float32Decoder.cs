namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// Turns two holding registers into an IEEE 754 float32.
/// </summary>
/// <remarks>
/// Design: a pure function with one responsibility, translation. NaN and infinity pass through unchanged:
/// whether such a value is trusted is a data quality rule (ADR-0002), and replacing it here with 0
/// would hide a device problem behind a plausible number (architecture rule 2).
/// </remarks>
internal static class Float32Decoder
{
    /// <summary>Decodes a float32 from two registers read in one request.</summary>
    /// <param name="first">The register with the lower address, as received.</param>
    /// <param name="second">The register with the higher address, as received.</param>
    /// <param name="order">Which register holds the high word, from the point binding.</param>
    /// <exception cref="ArgumentOutOfRangeException"><paramref name="order"/> is not a defined value.</exception>
    public static float Decode(ushort first, ushort second, WordOrder order)
    {
        // Each register is already a 16-bit number: the byte order inside it was handled on receipt [APP 4.2].
        // Only the order of the two halves is device-specific (ADR-0001).
        uint bits = order switch
        {
            WordOrder.HighWordFirst => ((uint)first << 16) | second,
            WordOrder.LowWordFirst => ((uint)second << 16) | first,
            _ => throw new ArgumentOutOfRangeException(nameof(order), order, "Unknown word order."),
        };

        // The same 32 bits read as a float: no arithmetic, no rounding.
        return BitConverter.UInt32BitsToSingle(bits);
    }
}
