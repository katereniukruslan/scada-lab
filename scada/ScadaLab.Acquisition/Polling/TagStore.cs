using System.Runtime.CompilerServices;
using System.Threading.Channels;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// Current values of all tags with a sequence number that grows on every change: Acquisition owns them (ADR-0013, ADR-0006).
/// </summary>
/// <remarks>
/// Design: a consistent snapshot under one lock. A snapshot's sequence number must match exactly the values in it, and the
/// changes must reach every subscriber in sequence order: a client drops every change whose sequence is not greater
/// than its snapshot's (ADR-0006). Writing the value, raising the sequence and queueing the change happen under the
/// same lock, so neither can drift. Pollers write about once a second per tag, so a plain lock costs nothing here.
/// The queues are unbounded in stage 0; a bounded queue with a policy per subscriber is stage 1 (backpressure).
/// </remarks>
internal sealed class TagStore(TimeProvider time) : ITagValues, ICalculatedTags
{
    private readonly Lock _lock = new();
    private readonly Dictionary<string, TagValue> _values = new(StringComparer.Ordinal);
    private readonly List<Channel<TagChange>> _subscribers = [];
    private long _sequence;

    /// <summary>Stores a value and publishes it, unless it is no change (report by exception).</summary>
    public void Set(TagValue value)
    {
        ArgumentNullException.ThrowIfNull(value);

        lock (_lock)
        {
            if (_values.TryGetValue(value.Name, out var current) && !IsChange(current, value))
            {
                return;
            }

            _values[value.Name] = value;
            _sequence++;

            var change = new TagChange(_sequence, value);
            foreach (var subscriber in _subscribers)
            {
                subscriber.Writer.TryWrite(change); // An unbounded channel always accepts.
            }
        }
    }

    /// <summary>
    /// A new value, quality or reason is a change; new timestamps alone are not. The stored value keeps the timestamps
    /// of the read in which it first appeared (ADR-0006, Deviations 2026-12-14).
    /// </summary>
    internal static bool IsChange(TagValue current, TagValue next) =>
        current.Value != next.Value || current.Quality != next.Quality || current.Reason != next.Reason;

    public TagSnapshot Snapshot()
    {
        lock (_lock)
        {
            return new TagSnapshot(_sequence, _values.Values.OrderBy(v => v.Name, StringComparer.Ordinal).ToArray());
        }
    }

    public async IAsyncEnumerable<IReadOnlyList<TagChange>> Changes(
        TimeSpan window, [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(window, TimeSpan.Zero);

        var queue = Channel.CreateUnbounded<TagChange>(new UnboundedChannelOptions { SingleReader = true });
        lock (_lock)
        {
            _subscribers.Add(queue);
        }

        try
        {
            while (await queue.Reader.WaitToReadAsync(cancellationToken))
            {
                await Task.Delay(window, time, cancellationToken);

                var batch = new List<TagChange>();
                while (queue.Reader.TryRead(out var change))
                {
                    batch.Add(change);
                }

                yield return batch;
            }
        }
        finally
        {
            lock (_lock)
            {
                _subscribers.Remove(queue);
            }
        }
    }
}
