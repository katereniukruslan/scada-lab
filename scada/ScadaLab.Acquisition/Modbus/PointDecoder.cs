using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// Translates a Modbus read of one point into a protocol-neutral <see cref="ReadOutcome"/>.
/// </summary>
/// <remarks>
/// Design: anti-corruption layer. Above this function nothing knows registers, exception codes or word order
/// (architecture rule 1); below it nothing knows data quality.
/// </remarks>
internal static class PointDecoder
{
    /// <summary>Number of registers a point of this type occupies.</summary>
    public static ushort RegisterCount(PointType type) => type switch
    {
        PointType.Float32 => 2,
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unknown point type."),
    };

    public static ReadOutcome ToOutcome(RegisterRead read, ModbusPointBinding binding) => read switch
    {
        RegisterRead.Registers { Values.Length: 2 } r when binding.Type == PointType.Float32 =>
            new ReadOutcome.Read(Float32Decoder.Decode(r.Values[0], r.Values[1], binding.WordOrder)),
        RegisterRead.Registers r =>
            throw new ArgumentException($"Expected {RegisterCount(binding.Type)} registers for {binding.Name}, got {r.Values.Length}.", nameof(read)),
        RegisterRead.NoAnswer => new ReadOutcome.CommFailed(),
        RegisterRead.Exception => new ReadOutcome.Rejected(),
        _ => throw new ArgumentOutOfRangeException(nameof(read), read, "Unknown register read."),
    };
}
