using ScadaLab.Acquisition;

namespace ScadaLab.History.Reading;

/// <summary>What a tag was during a range of time: the response of <c>GET /api/v1/history/tags/{name}</c>.</summary>
/// <param name="Tag">The tag name, e.g. <c>WTG01.ActivePower</c>.</param>
/// <param name="From">The start of the range asked for, UTC.</param>
/// <param name="To">The end of the range asked for, UTC.</param>
/// <param name="Spans">
/// In the order of time, inside the range, without overlaps. Where no span is, nobody was collecting: the value is unknown,
/// neither 0 nor the last one (ADR-0042).
/// </param>
internal sealed record TagHistoryResponse(string Tag, DateTimeOffset From, DateTimeOffset To, IReadOnlyList<HistorySpan> Spans);

/// <summary>A time during which the quality of the tag did not change.</summary>
/// <param name="From">When it began, UTC.</param>
/// <param name="To">When it ended, UTC.</param>
/// <param name="Min">
/// The lowest value of the span; equal to <paramref name="Max"/> when it was one value. <c>null</c> when there was none,
/// never 0. A Bad span after a lost link has the last value read; quality says it cannot be trusted.
/// </param>
/// <param name="Max">The highest value of the span; <c>null</c> exactly when <paramref name="Min"/> is.</param>
/// <param name="Mean">
/// The mean of the span, every value weighed by how long it held; <c>null</c> exactly when <paramref name="Min"/> is.
/// </param>
/// <param name="Quality">How far the values can be trusted.</param>
/// <param name="Reason">Why they are not Good; <c>None</c> exactly when quality is Good.</param>
internal sealed record HistorySpan(
    DateTimeOffset From, DateTimeOffset To, double? Min, double? Max, double? Mean, DataQuality Quality, QualityReason Reason);
