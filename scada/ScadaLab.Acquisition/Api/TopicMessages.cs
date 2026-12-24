namespace ScadaLab.Acquisition.Api;

/// <summary>Turns the one stream of changes into a message per topic: one for all tags, one for every device that changed.</summary>
/// <remarks>
/// A client of one device sees holes in the sequence, which counts the changes of all devices. <c>Previous</c> is
/// therefore the last sequence of the same topic: greater than the client's own only when a message was lost.
/// It has state and is not thread-safe: one instance for one stream.
/// </remarks>
internal sealed class TopicMessages
{
    private readonly Dictionary<string, long> _last = new(StringComparer.Ordinal);
    private long? _start;

    /// <param name="changes">The next batch of the stream: consecutive changes in sequence order, at least one.</param>
    public IReadOnlyList<TagsChangedMessage> Next(IReadOnlyList<TagChange> changes)
    {
        ArgumentNullException.ThrowIfNull(changes);
        ArgumentOutOfRangeException.ThrowIfZero(changes.Count);

        // What happened before the stream began is unknown, so a topic seen for the first time starts there, not at 0.
        _start ??= changes[0].Sequence - 1;

        var messages = new List<TagsChangedMessage> { Message(Topics.All, changes) };
        foreach (var device in changes.GroupBy(c => Topics.DeviceOf(c.Value.Name), StringComparer.Ordinal))
        {
            if (device.Key is not null)
            {
                messages.Add(Message(device.Key, device.ToList()));
            }
        }

        return messages;
    }

    private TagsChangedMessage Message(string topic, IReadOnlyList<TagChange> changes)
    {
        var previous = _last.GetValueOrDefault(topic, _start!.Value);
        var sequence = changes[^1].Sequence;
        _last[topic] = sequence;

        // Of several changes of one tag only the last is sent.
        var latest = new Dictionary<string, TagValue>(StringComparer.Ordinal);
        foreach (var change in changes)
        {
            latest[change.Value.Name] = change.Value;
        }

        return new(topic, previous, sequence, latest.Values.Select(TagValueResponse.From).ToArray());
    }
}
