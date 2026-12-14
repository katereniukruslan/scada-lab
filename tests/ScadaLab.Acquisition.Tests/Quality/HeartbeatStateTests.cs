using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Tests.Quality;

// ADR-0002, examples B1–B8: threshold 3 repeats in a row.
public class HeartbeatStateTests
{
    private static readonly QualityOptions Options = new();

    private static HeartbeatState After(params int[] readings) =>
        readings.Aggregate(HeartbeatState.Initial, (state, reading) => state.Next((ushort)reading));

    [Theory]
    [InlineData(new[] { 10, 11 }, 0, false)]                          // B1
    [InlineData(new[] { 10, 11, 11 }, 1, false)]                      // B2: one repeat is phase jitter
    [InlineData(new[] { 10, 11, 11, 11 }, 2, false)]                  // B3: boundary, still fine
    [InlineData(new[] { 10, 11, 11, 11, 11 }, 3, true)]               // B4: boundary, the device is stale
    [InlineData(new[] { 10, 11, 11, 11, 11, 12 }, 0, false)]          // B5: recovers at once
    [InlineData(new[] { 65534, 65535, 0 }, 0, false)]                 // B6: wraparound is a change
    [InlineData(new[] { 65535, 65535, 65535, 65535 }, 3, true)]       // B7: stuck at the maximum
    [InlineData(new[] { 4567, 0 }, 0, false)]                         // B8: device restart is a change
    public void Counts_repeats_and_detects_a_stale_heartbeat(int[] readings, int repeats, bool stale)
    {
        var state = After(readings);

        Assert.Equal(repeats, state.Repeats);
        Assert.Equal(stale, state.IsStale(Options));
    }

    [Fact]
    public void Initial_state_is_not_stale()
    {
        Assert.False(HeartbeatState.Initial.IsStale(Options));
    }
}
