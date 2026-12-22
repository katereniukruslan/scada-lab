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

    /// <summary>No answer: timeout, connection refused or broken, or a source that says it has lost its own device.</summary>
    public sealed record CommFailed : ReadOutcome;

    /// <summary>The device answered with a rejection, e.g. Modbus exception 02 or an OPC UA node that does not exist.</summary>
    public sealed record Rejected : ReadOutcome;
}
