using System.Globalization;
using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.OpcUa;

/// <summary>
/// Translates what an OPC UA server answered into the protocol-neutral cases of polling: a DataValue into a
/// <see cref="ReadOutcome"/>, the server state into a <see cref="HeartbeatReading"/>.
/// </summary>
/// <remarks>
/// Design: anti-corruption layer as pure functions. They take plain numbers (status code, state, boxed value),
/// not stack types, so the rules are tested without a server and without the OPC UA library.
/// </remarks>
internal static class OpcUaStatus
{
    // [UA Part 8 7.3] Table 61; codes as in the stack's StatusCodes.
    internal const uint BadNoCommunication = 0x80310000;

    // [UA Part 4 7.38] 7.38.2: "Waiting for the Server to obtain values from the underlying data source".
    internal const uint BadWaitingForInitialData = 0x80320000;

    // The server refuses the request itself: a wrong node or no right to read it [UA Part 4 7.38] 7.38.2. Our
    // configuration is wrong, a retry cannot help. Bad_ConfigurationError is not here: it is about the server's side.
    private const uint BadUserAccessDenied = 0x801F0000;
    private const uint BadNodeIdInvalid = 0x80330000;
    private const uint BadNodeIdUnknown = 0x80340000;
    private const uint BadAttributeIdInvalid = 0x80350000;
    private const uint BadNotReadable = 0x803A0000;

    /// <summary>The value of one variable, by its StatusCode, value and SourceTimestamp [UA Part 4 7.11].</summary>
    /// <param name="statusCode">The full 32-bit StatusCode.</param>
    /// <param name="value">The value as the stack boxed it, <c>null</c> for a NULL Variant.</param>
    /// <param name="sourceTimestamp">The SourceTimestamp, UTC, or <c>null</c> if the server sent none.</param>
    public static ReadOutcome ToOutcome(uint statusCode, object? value, DateTimeOffset? sourceTimestamp)
    {
        // [UA Part 4 7.38] Table 176: bits 30:31 are the severity, 00 Good, 01 Uncertain, 10 and 11 Bad.
        // The SubCode (bits 16:27) names the code; the low bits are flags that do not change it.
        var severity = statusCode >> 30;
        var code = statusCode & 0xFFFF0000;

        if (severity == 0)
        {
            // A Good number is a value. A Good value of another type means the binding points at the wrong variable.
            return AsDouble(value) is double number
                ? new ReadOutcome.Read(number, sourceTimestamp)
                : new ReadOutcome.Rejected();
        }

        return code switch
        {
            // The server is up but has lost its own device, or has not read it yet: the fault is behind the server.
            BadNoCommunication or BadWaitingForInitialData => new ReadOutcome.DeviceUnreachable(),

            BadUserAccessDenied or BadNodeIdInvalid or BadNodeIdUnknown or BadAttributeIdInvalid or BadNotReadable =>
                new ReadOutcome.Rejected(),

            // Any other Bad, known or not, and Uncertain for now: the server reports a problem and we do not guess
            // which one (ADR-0002, D8). Servers differ: OPC Foundation's UA-EdgeTranslator sends Bad_DataUnavailable
            // for a silent device. The reader logs the real code.
            _ => new ReadOutcome.SourceFailed(),
        };
    }

    /// <summary>The life counter of a device behind the server (ADR-0034).</summary>
    /// <param name="statusCode">The full 32-bit StatusCode.</param>
    /// <param name="value">The value as the stack boxed it: a UInt16 when it is good.</param>
    public static HeartbeatReading ToHeartbeat(uint statusCode, object? value) => ToOutcome(statusCode, value, null) switch
    {
        ReadOutcome.Read when value is ushort counter => new HeartbeatReading.Value(counter),
        // Nothing was read from the device, so its tags are lost as well: the link rule covers them.
        ReadOutcome.DeviceUnreachable => new HeartbeatReading.NoAnswer(),
        _ => new HeartbeatReading.Rejected(),
    };

    /// <summary>The link check: the server's <c>ServerStatus/State</c> [UA Part 5 12.6].</summary>
    /// <param name="statusCode">The StatusCode of the State read.</param>
    /// <param name="state">The ServerState value, <c>null</c> if it could not be read as a number.</param>
    public static HeartbeatReading ToLink(uint statusCode, int? state)
    {
        if (statusCode >> 30 != 0 || state is not int s)
        {
            return new HeartbeatReading.Rejected();
        }

        // [UA Part 5 12.6] Table 234: FAILED 1, NO_CONFIGURATION 2 ("does not transfer data"), SUSPENDED 3
        // ("not receiving or sending data"), SHUTDOWN 4 ("intended as an indication to Clients ... to orderly
        // disconnect"). In our own experiment the gateway kept answering Good with frozen values for about 5 s
        // in SHUTDOWN (docs/research/opc-ua/notes.md), so these states count as a lost link.
        // RUNNING 0, TEST 5, COMMUNICATION_FAULT 6 (affected items report their own Bad) and UNKNOWN 7: the server
        // serves data, every value carries its own status.
        return s is 1 or 2 or 3 or 4 ? new HeartbeatReading.NoAnswer() : new HeartbeatReading.Alive();
    }

    private static double? AsDouble(object? value) => value switch
    {
        double d => d,
        float or sbyte or byte or short or ushort or int or uint or long or ulong =>
            Convert.ToDouble(value, CultureInfo.InvariantCulture),
        _ => null,
    };
}
