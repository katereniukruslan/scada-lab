namespace ScadaLab.TurbineGateway.Polling;

/// <summary>The outcome of one poll of one turbine controller, in terms of no protocol.</summary>
/// <remarks>Design: a closed set of outcomes as types (a discriminated union), so the publisher must handle each one.</remarks>
internal abstract record TurbineReading(DateTimeOffset At)
{
    /// <summary>The controller answered: its values of one moment.</summary>
    public sealed record Values(double ActivePowerKw, double WindSpeedMs, DateTimeOffset At) : TurbineReading(At);

    /// <summary>The controller is reachable, but answered with an error; the reason is in the protocol's words, for the log.</summary>
    public sealed record DeviceError(string Reason, DateTimeOffset At) : TurbineReading(At);

    /// <summary>No answer: no connection, a timeout, a closed socket.</summary>
    public sealed record NoAnswer(string Reason, DateTimeOffset At) : TurbineReading(At);

    /// <summary>The gateway itself failed during the poll: a bug, not the turbine or the link. Details are in the log.</summary>
    public sealed record InternalError(DateTimeOffset At) : TurbineReading(At);
}
