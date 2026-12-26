using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Opc.Ua;
using ScadaLab.TurbineGateway.OpcUa;
using ScadaLab.TurbineGateway.Polling;
using StatusCodes = Opc.Ua.StatusCodes;

namespace ScadaLab.TurbineGateway.Tests;

// A bug in the gateway must not leave the last value looking Good to every OPC UA client (architecture rule 2).
public class TurbinePollerTests
{
    private const string Turbine = "WTG01";
    private static readonly DateTimeOffset At = new(2026, 12, 22, 11, 0, 0, TimeSpan.Zero);

    private readonly BaseDataVariableState _activePower = new(null);
    private readonly BaseDataVariableState _windSpeed = new(null);
    private readonly BaseDataVariableState _heartbeat = new(null);
    private readonly TurbinePoller _poller;

    public TurbinePollerTests()
    {
        var variables = new TurbineVariables();
        variables.Add(Turbine, TurbineSignal.ActivePower, new VariableWriter(_activePower, new SystemContext(null!)));
        variables.Add(Turbine, TurbineSignal.WindSpeed, new VariableWriter(_windSpeed, new SystemContext(null!)));
        variables.Add(Turbine, TurbineSignal.Heartbeat, new VariableWriter(_heartbeat, new SystemContext(null!), isCounter: true));
        _poller = new TurbinePoller(
            [], Options.Create(new GatewayOptions()), variables, TimeProvider.System, NullLogger<TurbinePoller>.Instance);
    }

    [Fact]
    public async Task An_unexpected_exception_replaces_the_last_Good_value_with_Bad_InternalError()
    {
        var good = await PollAsync(Answer, previous: null);
        Assert.Equal(StatusCodes.Good, _activePower.StatusCode);

        var failed = await PollAsync(Bug, good);

        Assert.IsType<TurbineReading.InternalError>(failed);
        Assert.Equal(StatusCodes.BadInternalError, _activePower.StatusCode);
        Assert.True(_activePower.Value.IsNull); // Bad carries NULL [UA Part 4 7.11].
        Assert.Equal(StatusCodes.BadInternalError, _windSpeed.StatusCode); // every signal of the turbine
    }

    [Fact]
    public async Task The_next_successful_poll_is_Good_again()
    {
        var failed = await PollAsync(Bug, previous: null);

        await PollAsync(Answer, failed);

        Assert.Equal(StatusCodes.Good, _activePower.StatusCode);
        Assert.Equal(1506.5, _activePower.Value.AsBoxedObject());
        Assert.Equal(8.25, _windSpeed.Value.AsBoxedObject());
        Assert.Equal((ushort)7, _heartbeat.Value.AsBoxedObject());
    }

    [Fact]
    public async Task Stopping_the_gateway_is_not_an_internal_error()
    {
        var good = await PollAsync(Answer, previous: null);
        using var stopping = new CancellationTokenSource();
        await stopping.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => _poller.PollOnceAsync(
            new FakeTurbine(token => Task.FromCanceled<TurbineReading>(token)), good, stopping.Token));

        Assert.Equal(StatusCodes.Good, _activePower.StatusCode);
    }

    private Task<TurbineReading> PollAsync(Func<CancellationToken, Task<TurbineReading>> read, TurbineReading? previous) =>
        _poller.PollOnceAsync(new FakeTurbine(read), previous, CancellationToken.None);

    private static Task<TurbineReading> Answer(CancellationToken cancellationToken) =>
        Task.FromResult<TurbineReading>(new TurbineReading.Values(1506.5, 8.25, 7, At));

    private static Task<TurbineReading> Bug(CancellationToken cancellationToken) =>
        throw new IndexOutOfRangeException("A bug in the poll.");

    // A turbine of no protocol at all: the poller needs only the port.
    private sealed class FakeTurbine(Func<CancellationToken, Task<TurbineReading>> read) : ITurbineReader
    {
        public string TurbineId => Turbine;

        public Task<TurbineReading> ReadAsync(CancellationToken cancellationToken) => read(cancellationToken);

        public void Dispose() { }
    }
}
