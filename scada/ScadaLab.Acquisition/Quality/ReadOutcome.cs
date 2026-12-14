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
    public sealed record Read(double Value) : ReadOutcome;

    /// <summary>No answer: timeout, connection refused or broken.</summary>
    public sealed record CommFailed : ReadOutcome;

    /// <summary>The device answered with a rejection, e.g. Modbus exception 02.</summary>
    public sealed record Rejected : ReadOutcome;
}
