using ScadaLab.Acquisition;

namespace ScadaLab.History.Reading;

/// <summary>What one change of a tag said, and from when until when it held.</summary>
internal readonly record struct HeldValue(
    DateTimeOffset From, DateTimeOffset To, double? Value, DataQuality Quality, QualityReason Reason, long PeriodId);

/// <summary>Turns the changes of a tag into not many more spans than a chart has places (ADR-0042).</summary>
/// <remarks>
/// Design: a pure function. Merging loses the order of the values inside a span, but never an extreme, a change of quality
/// or a gap: those are what the operator looks for.
/// </remarks>
internal static class HistorySpans
{
    /// <param name="held">In the order of time. Between two periods there is a gap; within one there is none.</param>
    /// <param name="from">The left edge of the chart.</param>
    /// <param name="to">The right edge, after <paramref name="from"/>.</param>
    /// <param name="points">How many places the chart has; above zero. Up to this many changes are not merged at all.</param>
    public static IReadOnlyList<HistorySpan> Merge(
        IReadOnlyList<HeldValue> held, DateTimeOffset from, DateTimeOffset to, int points)
    {
        ArgumentNullException.ThrowIfNull(held);
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(to, from);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(points);

        var place = (to - from) / points;
        var spans = new List<HistorySpan>();
        HeldValue? previous = null;
        foreach (var next in held)
        {
            if (held.Count > points && previous is HeldValue last && BelongTogether(last, next))
            {
                var span = spans[^1];
                spans[^1] = span with
                {
                    To = next.To,
                    Min = Lower(span.Min, next.Value),
                    Max = Higher(span.Max, next.Value),
                    Mean = MeanWith(span, next),
                };
            }
            else
            {
                spans.Add(new HistorySpan(next.From, next.To, next.Value, next.Value, next.Value, next.Quality, next.Reason));
            }

            previous = next;
        }

        return spans;

        // A value that held longer than a place stands alone: merged, its short neighbours would look as long as it was.
        bool BelongTogether(HeldValue a, HeldValue b) =>
            PlaceOf(a) == PlaceOf(b) && a.To - a.From < place && b.To - b.From < place
            && a.PeriodId == b.PeriodId && a.Quality == b.Quality && a.Reason == b.Reason
            && a.Value is null == b.Value is null;

        long PlaceOf(HeldValue value) => (value.From - from).Ticks / Math.Max(1, place.Ticks);
    }

    /// <summary>
    /// The mean by time, not by the number of changes: silence means "unchanged" (ADR-0006), so a value weighs as much as
    /// it held. Moved towards the next value instead of summed up: a constant stays exactly itself.
    /// </summary>
    private static double? MeanWith(HistorySpan span, HeldValue next) =>
        span.Mean is double mean && next.Value is double value
            ? mean + ((value - mean) * ((next.To - next.From) / (next.To - span.From)))
            : null;

    private static double? Lower(double? a, double? b) => a is double x && b is double y ? Math.Min(x, y) : null;

    private static double? Higher(double? a, double? b) => a is double x && b is double y ? Math.Max(x, y) : null;
}
