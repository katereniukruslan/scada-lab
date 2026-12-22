using System.Net.Sockets;
using FluentModbus;

namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// Which exceptions of a Modbus read mean "no answer from the device" (a communication failure) and which do not.
/// </summary>
/// <remarks>
/// Design: a pure decision table, kept apart from the recovery point that acts on it
/// (<see cref="ModbusDeviceConnection"/>), so every row is a unit test without sockets.
/// The table holds what FluentModbus 5.3.2 actually throws (own experiments, 2026-12-13;
/// docs/research/modbus/notes.md): re-check it with the tests when the library version changes.
/// </remarks>
internal static class ModbusFailures
{
    /// <summary>
    /// Whether <paramref name="exception"/> means the device did not answer.
    /// <c>false</c> for a shutdown of the application and for anything that looks like a bug in our code:
    /// those must propagate, not turn into "no communication".
    /// </summary>
    /// <param name="exception">The exception thrown by a connect or a read.</param>
    /// <param name="shutdown">The application's stopping token, not the per-request timeout token.</param>
    public static bool IsCommunicationFailure(Exception exception, CancellationToken shutdown)
    {
        ArgumentNullException.ThrowIfNull(exception);

        return exception switch
        {
            // Our own request timeout is a failure; the application stopping is not.
            OperationCanceledException => !shutdown.IsCancellationRequested,
            IOException or SocketException or TimeoutException or ModbusException or ObjectDisposedException => true,
            // FluentModbus 5.3.2 throws it with "The TCP connection closed unexpectedly" when the device closes the connection.
            InvalidOperationException => true,
            // Connect in FluentModbus 5.3.2 wraps a refused connection in AggregateException. ModbusDeviceConnection
            // connects the socket itself since 2026-12-22 (a refusal is then a SocketException); the row stays for the library's Connect.
            AggregateException aggregate => aggregate.InnerExceptions.Count > 0
                && aggregate.InnerExceptions.All(inner => IsCommunicationFailure(inner, shutdown)),
            _ => false,
        };
    }
}
