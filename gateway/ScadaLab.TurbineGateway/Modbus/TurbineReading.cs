namespace ScadaLab.TurbineGateway.Modbus;

/// <summary>The outcome of one poll of one turbine controller.</summary>
/// <remarks>Design: a closed set of outcomes as types (a discriminated union), so the publisher must handle each one.</remarks>
internal abstract record TurbineReading(DateTimeOffset At)
{
    /// <summary>The controller answered with the registers.</summary>
    public sealed record Value(double ActivePowerKw, DateTimeOffset At) : TurbineReading(At);

    /// <summary>The controller answered with a Modbus exception: it is reachable, but refused the request [APP 7].</summary>
    public sealed record DeviceError(int ExceptionCode, DateTimeOffset At) : TurbineReading(At);

    /// <summary>No answer: no connection, a timeout, a closed socket.</summary>
    public sealed record NoAnswer(string Reason, DateTimeOffset At) : TurbineReading(At);
}
