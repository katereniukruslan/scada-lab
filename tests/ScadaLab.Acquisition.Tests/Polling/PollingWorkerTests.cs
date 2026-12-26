using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Tests.Polling;

// ADR-0002, D7: an unexpected exception (a bug, not a lost link) must never leave an old value looking Good,
// and must not end the polling of this device or of any other.
public class PollingWorkerTests
{
    private const string Power = "WTG01.ActivePower";
    private const string Wind = "WTG01.WindSpeed";
    private const string OtherPower = "WTG02.ActivePower";
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(5);

    [Fact]
    public async Task F1_a_bug_while_reading_a_tag_makes_it_Bad_and_keeps_the_last_value()
    {
        var device = new FakeDevice("WTG01", Power);
        await using var polling = await Polling.StartAsync(device);
        await polling.UntilAsync(Power, t => t.Quality == DataQuality.Good);

        device.BrokenTag = Power;

        var tag = await polling.UntilAsync(Power, t => t.Quality == DataQuality.Bad);
        Assert.Equal(QualityReason.InternalError, tag.Reason);
        Assert.Equal(FakeDevice.Value, tag.Value);
        Assert.NotNull(tag.SourceTimestamp);
    }

    [Fact]
    public async Task F2_polling_of_the_device_goes_on_and_the_tag_recovers()
    {
        var device = new FakeDevice("WTG01", Power) { BrokenTag = Power };
        await using var polling = await Polling.StartAsync(device);
        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError);

        device.BrokenTag = null;

        await polling.UntilAsync(Power, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task F3_the_other_tags_of_the_device_stay_Good()
    {
        // The broken tag comes first: the one after it must still be read.
        var device = new FakeDevice("WTG01", Power, Wind) { BrokenTag = Power };
        await using var polling = await Polling.StartAsync(device);

        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError);
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task F4_a_bug_while_reading_the_heartbeat_makes_every_tag_of_the_device_Bad()
    {
        var device = new FakeDevice("WTG01", Power, Wind);
        await using var polling = await Polling.StartAsync(device);
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Good);

        device.BrokenHeartbeat = true;

        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError);
        await polling.UntilAsync(Wind, t => t.Reason == QualityReason.InternalError);
    }

    [Fact]
    public async Task A_bug_in_the_group_read_makes_every_tag_Bad_and_polling_goes_on()
    {
        var device = new FakeDevice("WTG01", Power, Wind);
        await using var polling = await Polling.StartAsync(device);
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Good);

        device.BrokenRead = true;
        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError && t.Value == FakeDevice.Value);
        await polling.UntilAsync(Wind, t => t.Reason == QualityReason.InternalError);

        device.BrokenRead = false;
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task A_tag_the_reader_forgot_is_Bad_not_silently_old()
    {
        await using var polling = await Polling.StartAsync(new FakeDevice("WTG01", Power, Wind) { ForgottenTag = Power });

        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError);
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task B9_a_rejected_heartbeat_makes_every_tag_Uncertain_until_it_can_be_read()
    {
        // The values arrive, but nobody can tell whether the device behind them is frozen.
        var device = new FakeDevice("WTG01", Power, Wind) { RejectedHeartbeat = true };
        await using var polling = await Polling.StartAsync(device);

        var tag = await polling.UntilAsync(Power, t => t.Value == FakeDevice.Value);
        Assert.Equal((DataQuality.Uncertain, QualityReason.ConfigError), (tag.Quality, tag.Reason));
        await polling.UntilAsync(Wind, t => t.Quality == DataQuality.Uncertain);

        device.RejectedHeartbeat = false;
        await polling.UntilAsync(Power, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task D6_a_frozen_device_behind_a_gateway_is_Uncertain_alone()
    {
        var gateway = new FakeDevice("TurbineGateway", Power, OtherPower) { FrozenBehind = "WTG01" };
        await using var polling = await Polling.StartAsync(gateway);

        var frozen = await polling.UntilAsync(Power, t => t.Quality == DataQuality.Uncertain);
        Assert.Equal((QualityReason.DeviceStale, FakeDevice.Value), (frozen.Reason, frozen.Value));
        var readsBefore = gateway.Reads;
        await polling.UntilAsync(OtherPower, _ => gateway.Reads > readsBefore + 5);
        Assert.Equal(DataQuality.Good, polling.Tag(OtherPower).Quality);

        gateway.FrozenBehind = null;
        await polling.UntilAsync(Power, t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task B9_a_rejected_heartbeat_is_logged_when_it_starts_not_on_every_poll()
    {
        var log = new WarningLog();
        var device = new FakeDevice("WTG01", Power) { RejectedHeartbeat = true };
        await using var polling = await Polling.StartAsync(log, device);

        await polling.UntilAsync(Power, _ => device.Reads > 5);

        Assert.Single(log.Messages, m => m.Contains("heartbeat", StringComparison.Ordinal));
    }

    [Fact]
    public async Task F5_another_device_is_still_polled()
    {
        var broken = new FakeDevice("WTG01", Power) { BrokenTag = Power };
        var healthy = new FakeDevice("WTG02", OtherPower);
        await using var polling = await Polling.StartAsync(broken, healthy);
        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError);

        var readsBefore = healthy.Reads;

        await polling.UntilAsync(OtherPower, t => t.Quality == DataQuality.Good && healthy.Reads > readsBefore + 2);
    }

    [Fact]
    public async Task F6_stopping_the_server_is_not_an_internal_error()
    {
        var device = new FakeDevice("WTG01", Power);
        var polling = await Polling.StartAsync(device);
        await polling.UntilAsync(Power, t => t.Quality == DataQuality.Good);
        device.HangUntilCancelled = true;
        await device.Hanging.WaitAsync(Wait);

        await polling.DisposeAsync();

        Assert.Equal(DataQuality.Good, polling.Tag(Power).Quality);
    }

    [Fact]
    public async Task Every_tag_carries_the_name_of_its_source_from_the_start_and_after_a_fault()
    {
        // ADR-0002, D9: the tag name says nothing about the source, WTG01 may be read through a gateway.
        var gateway = new FakeDevice("TurbineGateway", Power, OtherPower) { BrokenTag = Power };
        await using var polling = await Polling.StartAsync(gateway);

        await polling.UntilAsync(Power, t => t.Source == "TurbineGateway");
        await polling.UntilAsync(Power, t => t.Reason == QualityReason.InternalError && t.Source == "TurbineGateway");
        await polling.UntilAsync(OtherPower, t => t.Quality == DataQuality.Good && t.Source == "TurbineGateway");
    }

    /// <summary>A running <see cref="PollingWorker"/> over fake devices.</summary>
    private sealed class Polling : IAsyncDisposable
    {
        private readonly TagStore _store = new(TimeProvider.System);
        private readonly PollingWorker _worker;

        private Polling(ILoggerFactory log, IDeviceReader[] devices) => _worker = new PollingWorker(
            devices, new QualityOptions(), _store, TimeProvider.System, log);

        public static Task<Polling> StartAsync(params IDeviceReader[] devices) => StartAsync(NullLoggerFactory.Instance, devices);

        public static async Task<Polling> StartAsync(ILoggerFactory log, params IDeviceReader[] devices)
        {
            var polling = new Polling(log, devices);
            await polling._worker.StartAsync(CancellationToken.None);
            return polling;
        }

        public TagValue Tag(string name) => _store.Snapshot().Tags.Single(t => t.Name == name);

        public async Task<TagValue> UntilAsync(string name, Func<TagValue, bool> condition)
        {
            var deadline = DateTime.UtcNow + Wait;
            while (true)
            {
                var tag = _store.Snapshot().Tags.SingleOrDefault(t => t.Name == name);
                if (tag is not null && condition(tag))
                {
                    return tag;
                }

                Assert.True(DateTime.UtcNow < deadline, $"Timed out; {name} is {tag?.Quality} ({tag?.Reason}).");
                await Task.Delay(5);
            }
        }

        public async ValueTask DisposeAsync()
        {
            await _worker.StopAsync(CancellationToken.None);
            _worker.Dispose();
        }
    }

    /// <summary>Collects the warnings of the poll loop.</summary>
    private sealed class WarningLog : ILoggerFactory, ILogger
    {
        private readonly ConcurrentQueue<string> _messages = new();

        public IReadOnlyCollection<string> Messages => _messages;

        public ILogger CreateLogger(string categoryName) => this;

        public void AddProvider(ILoggerProvider provider) { }

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Warning;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (IsEnabled(logLevel))
            {
                _messages.Enqueue(formatter(state, exception));
            }
        }

        public void Dispose() { }
    }

    /// <summary>A device that answers every read, until a test switches a fault on.</summary>
    private sealed class FakeDevice(string name, params string[] tags) : IDeviceReader
    {
        public const double Value = 1026.46;

        private readonly TaskCompletionSource _hanging = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private volatile string? _brokenTag;
        private volatile bool _brokenHeartbeat;
        private volatile bool _rejectedHeartbeat;
        private volatile bool _brokenRead;
        private volatile bool _hangUntilCancelled;
        private volatile string? _frozenBehind;
        private volatile int _reads;

        public string? BrokenTag { get => _brokenTag; set => _brokenTag = value; }

        /// <summary>A tag the reader returns no outcome for.</summary>
        public string? ForgottenTag { get; init; }

        public bool BrokenRead { get => _brokenRead; set => _brokenRead = value; }

        public bool BrokenHeartbeat { get => _brokenHeartbeat; set => _brokenHeartbeat = value; }

        /// <summary>The device answers the heartbeat read with a refusal, as for a wrong address.</summary>
        public bool RejectedHeartbeat { get => _rejectedHeartbeat; set => _rejectedHeartbeat = value; }

        public bool HangUntilCancelled { get => _hangUntilCancelled; set => _hangUntilCancelled = value; }

        /// <summary>Completes when a read has started to hang.</summary>
        public Task Hanging => _hanging.Task;

        /// <summary>The device behind this source whose heartbeat stands still.</summary>
        public string? FrozenBehind { get => _frozenBehind; set => _frozenBehind = value; }

        public int Reads => _reads;

        public string Name => name;

        public string Endpoint => "fake";

        public TimeSpan PollPeriod => TimeSpan.FromMilliseconds(10);

        public IReadOnlyList<TagDefinition> Tags { get; } = [.. tags.Select(t => new TagDefinition(t, "kW", t.Split('.')[0]))];

        public Task<HeartbeatReading> ReadHeartbeatAsync(CancellationToken cancellationToken) => BrokenHeartbeat
            ? throw new IndexOutOfRangeException("A bug in the heartbeat read.")
            : Task.FromResult<HeartbeatReading>(
                RejectedHeartbeat ? new HeartbeatReading.Rejected() : new HeartbeatReading.NotConfigured());

        public async Task<TagReadings> ReadTagsAsync(CancellationToken cancellationToken)
        {
            if (HangUntilCancelled)
            {
                _hanging.TrySetResult();
                await Task.Delay(Timeout.Infinite, cancellationToken);
            }

            if (BrokenRead)
            {
                throw new IndexOutOfRangeException("A bug in the group read.");
            }

            var counter = (ushort)Interlocked.Increment(ref _reads);
            var outcomes = Tags.Where(tag => tag.Name != ForgottenTag).ToDictionary(tag => tag.Name, tag => ReadOutcome.Of(() =>
                tag.Name == BrokenTag ? throw new IndexOutOfRangeException("A bug in the tag read.") : new ReadOutcome.Read(Value)));
            return new TagReadings(outcomes, Tags.Select(t => t.Device!).Distinct().ToDictionary(
                device => device, HeartbeatReading (device) => new HeartbeatReading.Value(device == FrozenBehind ? (ushort)0 : counter)));
        }

        public void Dispose() { }
    }
}
