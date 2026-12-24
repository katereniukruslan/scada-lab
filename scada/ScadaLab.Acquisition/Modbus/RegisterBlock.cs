namespace ScadaLab.Acquisition.Modbus;

/// <summary>Neighbouring points of a device that one request reads.</summary>
/// <param name="Address">Protocol address (0-based) of the first register.</param>
/// <param name="Count">Number of registers, 1–125.</param>
/// <param name="Points">The points inside the block.</param>
internal sealed record RegisterBlock(ushort Address, ushort Count, IReadOnlyList<ModbusPointBinding> Points)
{
    /// <summary>The most registers one request may read [APP 6.3].</summary>
    public const int MaxRegisters = 125;

    /// <summary>
    /// Groups points whose registers touch or overlap. A gap always starts a new block: a device may answer exception 02
    /// for a request that crosses registers it does not have, as ours does (docs/modbus-map.md).
    /// </summary>
    public static IReadOnlyList<RegisterBlock> Plan(IEnumerable<ModbusPointBinding> points)
    {
        ArgumentNullException.ThrowIfNull(points);

        var blocks = new List<RegisterBlock>();
        foreach (var point in points.OrderBy(p => p.Address))
        {
            var end = point.Address + PointDecoder.RegisterCount(point.Type);
            if (blocks is [.., var last]
                && point.Address <= last.Address + last.Count
                && end - last.Address <= MaxRegisters)
            {
                var count = Math.Max(last.Count, end - last.Address);
                blocks[^1] = new RegisterBlock(last.Address, (ushort)count, [.. last.Points, point]);
            }
            else
            {
                blocks.Add(Of(point));
            }
        }

        return blocks;
    }

    /// <summary>A block with one point.</summary>
    public static RegisterBlock Of(ModbusPointBinding point) =>
        new(point.Address, PointDecoder.RegisterCount(point.Type), [point]);

    /// <summary>The part of this block's answer that belongs to <paramref name="point"/>.</summary>
    public RegisterRead Slice(RegisterRead read, ModbusPointBinding point) => read is RegisterRead.Registers registers
        ? new RegisterRead.Registers(registers.Values.AsSpan(point.Address - Address, PointDecoder.RegisterCount(point.Type)).ToArray())
        : read;
}
