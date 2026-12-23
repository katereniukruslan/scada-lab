namespace ScadaLab.Acquisition.Quality;

/// <summary>
/// What one read of a tag ended with, in protocol-neutral terms: the adapter translates timeouts, closed connections
/// and exception responses into these cases, so the quality rules know nothing about Modbus (architecture rule 1).
/// </summary>
/// <remarks>Design: a closed set of cases (a discriminated union) — each rule handles every case explicitly.</remarks>
internal abstract record ReadOutcome
{
    private ReadOutcome() { }

    /// <summary>The device answered with a value (it may still be NaN or infinity).</summary>
    /// <param name="Value">The value as read.</param>
    /// <param name="SourceTimestamp">
    /// When the source measured the value, if the protocol carries it (OPC UA does, Modbus does not);
    /// <c>null</c> means the time of the response (ADR-0002, D3).
    /// </param>
    public sealed record Read(double Value, DateTimeOffset? SourceTimestamp = null) : ReadOutcome;

    /// <summary>No answer from the source: timeout, connection refused or broken.</summary>
    public sealed record CommFailed : ReadOutcome;

    /// <summary>The source (a gateway) answered that it has no data from the device behind it (ADR-0002, D8).</summary>
    public sealed record DeviceUnreachable : ReadOutcome;

    /// <summary>
    /// The source answered with a problem of its own or one the adapter does not know: the request was fine, the value
    /// is not usable (ADR-0002, D8).
    /// </summary>
    public sealed record SourceFailed : ReadOutcome;

    /// <summary>The source rejected the request itself, e.g. Modbus exception 02 or an OPC UA node that does not exist.</summary>
    public sealed record Rejected : ReadOutcome;
}
