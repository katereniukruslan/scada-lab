namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// Current values of all tags with a version that grows on every write: Acquisition owns them (ADR-0013, ADR-0006).
/// </summary>
/// <remarks>
/// Design: a consistent snapshot under one lock. A snapshot's version must match exactly the values in it: a client
/// drops every update whose version is not greater than the snapshot's (ADR-0006), so a version counted ahead of its
/// values would lose an update. Pollers write about once a second per tag, so a plain lock costs nothing here.
/// </remarks>
internal sealed class TagStore
{
    private readonly Lock _lock = new();
    private readonly Dictionary<string, TagValue> _values = new(StringComparer.Ordinal);
    private long _version;

    public void Set(TagValue value)
    {
        ArgumentNullException.ThrowIfNull(value);

        lock (_lock)
        {
            _values[value.Name] = value;
            _version++;
        }
    }

    /// <summary>All current values, ordered by tag name, and the version they belong to.</summary>
    public TagSnapshot Snapshot()
    {
        lock (_lock)
        {
            return new TagSnapshot(_version, _values.Values.OrderBy(v => v.Name, StringComparer.Ordinal).ToArray());
        }
    }
}

/// <summary>The values of all tags at one version of the <see cref="TagStore"/>.</summary>
internal sealed record TagSnapshot(long Version, IReadOnlyList<TagValue> Tags);
