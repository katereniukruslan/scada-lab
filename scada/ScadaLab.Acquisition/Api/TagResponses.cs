using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.Api;

/// <summary>The current value of every configured tag: the response of <c>GET /api/v1/tags</c>.</summary>
/// <param name="Version">
/// Grows with every stored tag value. A live update with a version not greater than this one is already in the
/// snapshot (ADR-0006). Starts again when the server restarts.
/// </param>
/// <param name="Tags">All tags, ordered by name.</param>
/// <remarks>
/// Design: a separate response type, not <see cref="TagValue"/> itself. The domain type and the JSON shape change
/// for different reasons, and the mapping below is the only place where they meet (ADR-0015, decisions D1 and D5
/// in <c>docs/lab/api-contract-predictions.md</c>).
/// </remarks>
internal sealed record TagSnapshotResponse(long Version, IReadOnlyList<TagValueResponse> Tags)
{
    public static TagSnapshotResponse From(TagSnapshot snapshot) =>
        new(snapshot.Version, snapshot.Tags.Select(TagValueResponse.From).ToArray());
}

/// <summary>A tag value with its quality and timestamps (ADR-0002).</summary>
/// <param name="Name">The tag name, e.g. <c>WTG01.ActivePower</c>.</param>
/// <param name="Value">
/// <c>null</c> when there is no value, never 0. A Bad value after a lost link keeps the last value read;
/// quality says it cannot be trusted.
/// </param>
/// <param name="Unit">The engineering unit, e.g. <c>kW</c>.</param>
/// <param name="Quality">How far the value can be trusted.</param>
/// <param name="Reason">Why the value is not Good; <c>None</c> exactly when quality is Good.</param>
/// <param name="SourceTimestamp">
/// When the device measured the value; for Modbus, when the response arrived. UTC; <c>null</c> exactly when value is.
/// </param>
/// <param name="ReceivedTimestamp">When the server received the value. UTC; <c>null</c> exactly when value is.</param>
internal sealed record TagValueResponse(
    string Name,
    double? Value,
    string Unit,
    DataQuality Quality,
    QualityReason Reason,
    DateTimeOffset? SourceTimestamp,
    DateTimeOffset? ReceivedTimestamp)
{
    public static TagValueResponse From(TagValue value) =>
        new(value.Name, value.Value, value.Unit, value.Quality, value.Reason, value.SourceTimestamp, value.ReceivedTimestamp);
}
