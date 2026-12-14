using ScadaLab.Simulator.Faults;

namespace ScadaLab.Simulator.Tests;

public class FaultOptionsTests
{
    [Fact]
    public void No_fault_by_default()
    {
        Assert.False(new FaultOptions().IsFrozen(TimeSpan.FromDays(1)));
    }

    [Theory]
    [InlineData(9.999, false)]   // just before
    [InlineData(10, true)]       // boundary: frozen from exactly FreezeAfter
    [InlineData(60, true)]
    public void Logic_freezes_from_FreezeAfter_on(double elapsedSeconds, bool frozen)
    {
        var faults = new FaultOptions { FreezeAfter = TimeSpan.FromSeconds(10) };

        Assert.Equal(frozen, faults.IsFrozen(TimeSpan.FromSeconds(elapsedSeconds)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void FreezeAfter_must_be_positive(double seconds)
    {
        Assert.False(new FaultOptions { FreezeAfter = TimeSpan.FromSeconds(seconds) }.IsValid());
    }
}
