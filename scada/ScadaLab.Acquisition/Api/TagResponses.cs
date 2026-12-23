namespace ScadaLab.Acquisition.Api;

/// <summary>The current value of every configured tag: the response of <c>GET /api/v1/tags</c>.</summary>
/// <param name="Sequence">
/// The number of the last change in the snapshot: grows by one with every change of a value, quality or reason. A live
/// change with a sequence not greater than this one is already in the snapshot (ADR-0006). Starts again when the
/// server restarts. Not the contract version.
/// </param>
/// <param name="Tags">All tags, ordered by name.</param>
/// <remarks>
/// Design: a separate response type, not <see cref="TagValue"/> itself. The domain type and the JSON shape change
/// for different reasons, and the mapping below is the only place where they meet (ADR-0015, decisions D1 and D5
/// in <c>docs/lab/api-contract-predictions.md</c>). Public: the module's delivery contract, shared by REST and the hub.
/// </remarks>
public sealed record TagSnapshotResponse(long Sequence, IReadOnlyList<TagValueResponse> Tags)
{
    public static TagSnapshotResponse From(TagSnapshot snapshot) =>
        new(snapshot.Sequence, snapshot.Tags.Select(TagValueResponse.From).ToArray());
}

/// <summary>A tag value with its quality and timestamps (ADR-0002).</summary>
/// <param name="Name">The tag name, e.g. <c>WTG01.ActivePower</c>.</param>
/// <param name="Value">
/// <c>null</c> when there is no value, never 0. A Bad value after a lost link keeps the last value read;
/// quality says it cannot be trusted.
/// </param>
/// <param name="Unit">The engineering unit, e.g. <c>kW</c>.</param>
/// <param name="Source">
/// The data source the tag is read from, e.g. <c>TurbineGateway</c>: a device, or a gateway with many devices behind it.
/// When every tag of a source is Bad with reason <c>CommFailure</c>, the source itself is silent.
/// </param>
/// <param name="Quality">How far the value can be trusted.</param>
/// <param name="Reason">Why the value is not Good; <c>None</c> exactly when quality is Good.</param>
/// <param name="SourceTimestamp">
/// When the device measured the value; for Modbus, when the response arrived. For a value that has not changed, the
/// read in which it first appeared (report by exception, ADR-0006). UTC; <c>null</c> exactly when value is.
/// </param>
/// <param name="ReceivedTimestamp">
/// When the server received the value; for a value that has not changed, the first time. UTC; <c>null</c> exactly when
/// value is.
/// </param>
public sealed record TagValueResponse(
    string Name,
    double? Value,
    string Unit,
    string Source,
    DataQuality Quality,
    QualityReason Reason,
    DateTimeOffset? SourceTimestamp,
    DateTimeOffset? ReceivedTimestamp)
{
    public static TagValueResponse From(TagValue value) =>
        new(value.Name, value.Value, value.Unit, value.Source, value.Quality, value.Reason, value.SourceTimestamp, value.ReceivedTimestamp);
}
