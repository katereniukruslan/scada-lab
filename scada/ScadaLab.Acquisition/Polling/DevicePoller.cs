using System.Globalization;
using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// One poll of one device: read the heartbeat, read all tags, apply the quality rules, store and log.
/// Knows no protocol: the device is an <see cref="IDeviceReader"/>.
/// </summary>
/// <remarks>
/// Design: functional core, imperative shell. The decisions are in <see cref="QualityRules"/> and
/// <see cref="HeartbeatState"/>; this class only does the I/O around them.
/// Design: a recovery point. The adapters already turn lost links and rejections into outcomes, so an exception that
/// arrives here is a bug. It is logged and the tag becomes Bad (ADR-0002, D7): if it left the poll loop, the loop would
/// end and the last value would look Good for ever.
/// </remarks>
internal sealed class DevicePoller(IDeviceReader device, QualityOptions quality, TagStore store, ILogger logger)
{
    private HeartbeatState _heartbeat = HeartbeatState.Initial;
    private bool _heartbeatRejected;
    private readonly Dictionary<string, TagValue> _values =
        device.Tags.ToDictionary(t => t.Name, t => TagValue.NoDataYet(t.Name, t.Unit, device.Name), StringComparer.Ordinal);

    public void PublishInitialValues()
    {
        foreach (var value in _values.Values)
        {
            store.Set(value);
        }
    }

    public async Task PollAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        HeartbeatReading heartbeat;
        try
        {
            heartbeat = await device.ReadHeartbeatAsync(cancellationToken);
        }
        catch (Exception e) when (!IsShutdown(e, cancellationToken))
        {
            // Without the heartbeat nothing is known about the device: every tag is affected (D7).
            BreakAll(e, "the heartbeat");
            return;
        }

        // Only a successful read moves the heartbeat state; a failed read is the link rule's business (ADR-0002, D6).
        if (heartbeat is HeartbeatReading.Value value)
        {
            _heartbeat = _heartbeat.Next(value.Counter);
        }

        var linkDown = heartbeat is HeartbeatReading.NoAnswer;
        if (!linkDown)
        {
            NoteRejected(heartbeat is HeartbeatReading.Rejected);
        }

        var freshness = _heartbeatRejected ? Freshness.Unverifiable
            : _heartbeat.IsStale(quality) ? Freshness.Stale
            : Freshness.Fresh;

        IReadOnlyDictionary<string, ReadOutcome>? outcomes = null;
        if (!linkDown)
        {
            try
            {
                outcomes = await device.ReadTagsAsync(cancellationToken);
            }
            catch (Exception e) when (!IsShutdown(e, cancellationToken))
            {
                BreakAll(e, "the tags");
                return;
            }
        }

        foreach (var tag in device.Tags)
        {
            var previous = _values[tag.Name];
            // The heartbeat got no answer: the link is down, so the tags were not asked for and did not wait for a timeout.
            var outcome = outcomes is null
                ? new ReadOutcome.CommFailed()
                : outcomes.GetValueOrDefault(tag.Name)
                    ?? new ReadOutcome.Broken(new InvalidOperationException($"The reader returned no outcome for {tag.Name}."));

            // Only this tag is affected (D7). Logged when it starts, not on every poll.
            if (outcome is ReadOutcome.Broken { Error: var error } && previous.Reason != QualityReason.InternalError)
            {
                logger.LogError(error, "{Tag}: internal error while polling", tag.Name);
            }

            Publish(QualityRules.Next(previous, outcome, freshness, now, quality));
        }
    }

    // Logged when it starts, not on every poll. A lost link says nothing about the address, so it does not end it.
    private void NoteRejected(bool rejected)
    {
        if (rejected && !_heartbeatRejected)
        {
            logger.LogWarning(
                "{Device}: the heartbeat cannot be read, {Endpoint} rejects the request; a frozen device would go unnoticed, so its tags are not Good. Check the configured heartbeat",
                device.Name, device.Endpoint);
        }

        _heartbeatRejected = rejected;
    }

    private void BreakAll(Exception error, string what)
    {
        if (_values.Values.Any(v => v.Reason != QualityReason.InternalError))
        {
            logger.LogError(error, "{Device}: internal error while reading {What}", device.Name, what);
        }

        foreach (var tag in device.Tags)
        {
            Publish(QualityRules.AfterInternalError(_values[tag.Name]));
        }
    }

    private void Publish(TagValue next)
    {
        var previous = _values[next.Name];
        _values[next.Name] = next;
        store.Set(next);
        Log(previous, next);
    }

    // The server is stopping: the cancellation must leave the loop, it is not an error.
    private static bool IsShutdown(Exception exception, CancellationToken stopping) =>
        exception is OperationCanceledException && stopping.IsCancellationRequested;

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
