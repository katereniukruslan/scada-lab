using System.Net.Sockets;
using ScadaLab.Acquisition.Modbus;

namespace ScadaLab.Acquisition.Tests.Modbus;

/// <summary>
/// The decision table of <see cref="ModbusFailures"/>: which exceptions of a read mean "no answer".
/// FluentModbus types are not visible to this project (PrivateAssets="compile", ADR-0013): the
/// exception-response case (<c>ModbusException</c>) is covered by the integration test of scenario S-04.
/// </summary>
public class ModbusFailuresTests
{
    private static readonly CancellationToken Running = CancellationToken.None;

    [Fact]
    public void Own_request_timeout_is_a_communication_failure() =>
        Assert.True(ModbusFailures.IsCommunicationFailure(new OperationCanceledException(), Running));

    [Fact]
    public void Shutdown_of_the_application_is_not_a_communication_failure()
    {
        using var shutdown = new CancellationTokenSource();
        shutdown.Cancel();

        Assert.False(ModbusFailures.IsCommunicationFailure(new TaskCanceledException(), shutdown.Token));
    }

    public static TheoryData<Exception> NetworkFailures => new()
    {
        new SocketException((int)SocketError.ConnectionRefused),
        new IOException("Connection reset by peer"),
        new TimeoutException(),
        new ObjectDisposedException("socket"),
        // FluentModbus 5.3.2 when the device closes the connection (own experiment, 2026-12-13).
        new InvalidOperationException("The TCP connection closed unexpectedly."),
        // FluentModbus 5.3.2 Connect on a refused connection (own experiment, 2026-12-13).
        new AggregateException(new SocketException((int)SocketError.ConnectionRefused)),
    };

    [Theory]
    [MemberData(nameof(NetworkFailures))]
    public void Network_failures_are_communication_failures(Exception exception) =>
        Assert.True(ModbusFailures.IsCommunicationFailure(exception, Running));

    public static TheoryData<Exception> OurBugs => new()
    {
        new NullReferenceException(),
        new ArgumentException("bad argument"),
        new IndexOutOfRangeException(),
        // A bug hidden among network errors must still surface.
        new AggregateException(new SocketException((int)SocketError.ConnectionRefused), new NullReferenceException()),
        // Nothing inside: no evidence of a network failure.
        new AggregateException(),
    };

    [Theory]
    [MemberData(nameof(OurBugs))]
    public void Bugs_in_our_code_are_not_communication_failures(Exception exception) =>
        Assert.False(ModbusFailures.IsCommunicationFailure(exception, Running));
}
