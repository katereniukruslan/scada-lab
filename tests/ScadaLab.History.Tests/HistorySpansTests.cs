using ScadaLab.Acquisition;
using ScadaLab.History.Reading;

namespace ScadaLab.History.Tests;

/// <summary>Examples T1–T6, T8 and T9 of docs/plan/stage-1.md. The range is 100 s with 10 places: a place is 10 s.</summary>
public class HistorySpansTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void T1_not_more_changes_than_places_are_a_span_each()
    {
        var spans = Merge(Seconds(0, 10, second => second));

        Assert.Equal(Enumerable.Range(0, 10).Select(v => ((double?)v, (double?)v)), spans.Select(s => (s.Min, s.Max)));
    }

    [Fact]
    public void T2_neighbours_in_one_place_are_merged_and_a_peak_stays()
    {
        var spans = Merge(Seconds(0, 100, second => second == 55 ? 3600 : 1000));

        Assert.Equal(10, spans.Count);
        Assert.Equal((At(50), At(60), 1000.0, 3600.0), (spans[5].From, spans[5].To, spans[5].Min, spans[5].Max));
        Assert.All(spans.Where((_, i) => i != 5), s => Assert.Equal(1000, s.Max));
    }

    [Fact]
    public void T3_one_second_of_Bad_is_a_span_of_its_own()
    {
        var held = Seconds(0, 100, _ => 1000);
        held[55] = held[55] with { Quality = DataQuality.Bad, Reason = QualityReason.CommFailure };

        var spans = Merge(held);

        var bad = Assert.Single(spans, s => s.Quality == DataQuality.Bad);
        Assert.Equal((At(55), At(56)), (bad.From, bad.To));
        Assert.Equal(12, spans.Count);
    }

    [Fact]
    public void T4_a_gap_stays_a_gap_even_inside_one_place()
    {
        // Two periods, nobody collected from 52 to 54 s.
        var held = Seconds(0, 52, _ => 1000).Concat(Seconds(54, 46, _ => 1000, period: 2)).ToArray();

        var spans = Merge(held);

        Assert.Contains(spans, s => s.To == At(52));
        Assert.Contains(spans, s => s.From == At(54));
        Assert.DoesNotContain(spans, s => s.From < At(53) && s.To > At(53));
    }

    [Fact]
    public void T6_no_value_stays_no_value_and_is_not_merged_with_one()
    {
        var held = Seconds(0, 20, second => second < 5 ? null : 1000, DataQuality.Bad, QualityReason.CommFailure);

        var spans = Merge(held);

        Assert.Equal([((double?)null, (double?)null), (1000, 1000), (1000, 1000)], spans.Select(s => (s.Min, s.Max)));
        Assert.Null(spans[0].Mean);
    }

    [Fact]
    public void T8_a_value_that_held_long_does_not_stretch_its_short_neighbours()
    {
        var held = Seconds(0, 20, second => second * 100).Append(Held(20, 100, 1900)).ToArray();

        var spans = Merge(held);

        Assert.Equal((At(20), At(100), 1900.0, 1900.0), (spans[^1].From, spans[^1].To, spans[^1].Min, spans[^1].Max));
        Assert.Equal((0.0, 900.0), (spans[0].Min, spans[0].Max));
    }

    [Fact]
    public void T9_the_mean_weighs_a_value_by_how_long_it_held()
    {
        // Two changes in the first place; the rest only makes them more than the places.
        var held = Seconds(10, 90, _ => 0).Prepend(Held(9, 10, 4000)).Prepend(Held(0, 9, 1000)).ToArray();

        var first = Merge(held)[0];

        Assert.Equal((At(0), At(10)), (first.From, first.To));
        Assert.Equal(1300, first.Mean!.Value, precision: 9);
    }

    [Fact]
    public void The_mean_of_a_constant_is_the_constant() =>
        Assert.All(Merge(Seconds(0, 100, _ => 0.1)), s => Assert.Equal((0.1, 0.1, 0.1), (s.Min, s.Max, s.Mean)));

    [Fact]
    public void Nothing_collected_is_no_span() => Assert.Empty(Merge([]));

    private static IReadOnlyList<HistorySpan> Merge(IReadOnlyList<HeldValue> held) => HistorySpans.Merge(held, T0, At(100), points: 10);

    private static HeldValue[] Seconds(
        int from, int count, Func<int, double?> value,
        DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None, long period = 1) =>
        Enumerable.Range(from, count).Select(s => Held(s, s + 1, value(s), quality, reason, period)).ToArray();

    private static HeldValue Held(
        double from, double to, double? value,
        DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None, long period = 1) =>
        new(At(from), At(to), value, quality, reason, period);

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);
}
