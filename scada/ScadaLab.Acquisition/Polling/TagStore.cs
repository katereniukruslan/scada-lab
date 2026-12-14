using System.Collections.Concurrent;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// Current values of all tags: Acquisition owns them (ADR-0013). Week 3 adds the public snapshot and change stream on top.
/// </summary>
internal sealed class TagStore
{
    private readonly ConcurrentDictionary<string, TagValue> _values = new(StringComparer.Ordinal);

    public void Set(TagValue value) => _values[value.Name] = value;

    public IReadOnlyCollection<TagValue> All() => _values.Values.ToArray();
}
