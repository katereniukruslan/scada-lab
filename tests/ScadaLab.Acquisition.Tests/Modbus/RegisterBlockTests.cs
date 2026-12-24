using ScadaLab.Acquisition.Modbus;

namespace ScadaLab.Acquisition.Tests.Modbus;

// ADR-0038, step 1: neighbouring registers are one request, a gap in the register map never is.
public class RegisterBlockTests
{
    [Fact]
    public void Neighbouring_points_are_one_block_in_any_configured_order()
    {
        var block = Assert.Single(RegisterBlock.Plan([Point(4), Point(0), Point(2)]));

        Assert.Equal((0, 6), (block.Address, block.Count));
        Assert.Equal(["T0", "T2", "T4"], block.Points.Select(p => p.Name));
    }

    [Fact]
    public void A_gap_of_one_register_starts_a_new_block()
    {
        var blocks = RegisterBlock.Plan([Point(0), Point(3)]);

        Assert.Equal([(0, 2), (3, 2)], blocks.Select(b => ((int)b.Address, (int)b.Count)));
    }

    [Fact]
    public void A_block_has_at_most_125_registers_and_never_splits_a_point()
    {
        var blocks = RegisterBlock.Plan(Enumerable.Range(0, 100).Select(i => Point(2 * i)));

        Assert.Equal([(0, 124), (124, 76)], blocks.Select(b => ((int)b.Address, (int)b.Count)));
    }

    [Fact]
    public void Two_tags_on_one_register_and_the_last_address_are_fine()
    {
        Assert.Equal(2, Assert.Single(RegisterBlock.Plan([Point(7), Point(7)])).Points.Count);
        Assert.Equal(2, Assert.Single(RegisterBlock.Plan([Point(65534)])).Count);
    }

    [Fact]
    public void A_point_gets_its_own_registers_of_the_answer()
    {
        var block = Assert.Single(RegisterBlock.Plan([Point(10), Point(12)]));

        var read = block.Slice(new RegisterRead.Registers([1, 2, 3, 4]), block.Points[1]);

        Assert.Equal(new ushort[] { 3, 4 }, Assert.IsType<RegisterRead.Registers>(read).Values);
    }

    private static ModbusPointBinding Point(int address) => new() { Name = $"T{address}", Unit = "kW", Address = (ushort)address };
}
