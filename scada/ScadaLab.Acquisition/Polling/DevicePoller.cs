using System.Globalization;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// One poll of one device: read the heartbeat, read every tag, apply the quality rules, store and log.
/// Knows no protocol: the device is an <see cref="IDeviceReader"/>.
/// </summary>
/// <remarks>
/// Design: functional core, imperative shell. The decisions are in <see cref="QualityRules"/> and
/// <see cref="HeartbeatState"/>; this class only does the I/O around them.
/// </remarks>
internal sealed class DevicePoller(IDeviceReader device, QualityOptions quality, TagStore store, ILogger logger)
{
    private HeartbeatState _heartbeat = HeartbeatState.Initial;
    private readonly Dictionary<string, TagValue> _values =
        device.Tags.ToDictionary(t => t.Name, t => TagValue.NoDataYet(t.Name, t.Unit), StringComparer.Ordinal);

    public void PublishInitialValues()
    {
        foreach (var value in _values.Values)
        {
            store.Set(value);
        }
    }

    public async Task PollAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        var heartbeat = await device.ReadHeartbeatAsync(cancellationToken);

        // Only a successful read moves the heartbeat state; a failed read is the link rule's business (ADR-0002, D6).
        if (heartbeat is HeartbeatReading.Value value)
        {
            _heartbeat = _heartbeat.Next(value.Counter);
        }

        var stale = _heartbeat.IsStale(quality);
        var linkDown = heartbeat is HeartbeatReading.NoAnswer;

        foreach (var tag in device.Tags)
        {
            // The heartbeat got no answer: the link is down, so do not wait for one more timeout per tag.
            var outcome = linkDown ? new ReadOutcome.CommFailed() : await device.ReadAsync(tag, cancellationToken);

            var previous = _values[tag.Name];
            var next = QualityRules.Next(previous, outcome, stale, now, quality);
            _values[tag.Name] = next;
            store.Set(next);
            Log(previous, next);
        }
    }

    private void Log(TagValue previous, TagValue next)
    {
        if (previous.Quality != next.Quality || previous.Reason != next.Reason)
        {
            logger.LogWarning("{Tag}: quality {From} → {To} ({Reason}), {Value}",
                next.Name, previous.Quality, next.Quality, next.Reason, Show(next, withTime: true));
        }

        logger.LogInformation("{Tag} = {Value}, {Quality}", next.Name, Show(next, withTime: false), next.Quality);
    }

    // Missing data is shown as "no data", never as 0 (architecture rule 2).
    private static string Show(TagValue tag, bool withTime) => tag.Value is double v
        ? $"{v.ToString("0.##", CultureInfo.InvariantCulture)} {tag.Unit}" + (withTime ? $" from {tag.SourceTimestamp:HH:mm:ss} UTC" : "")
        : "no data";
}
