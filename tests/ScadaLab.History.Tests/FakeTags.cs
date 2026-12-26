using ScadaLab.Acquisition;

namespace ScadaLab.History.Tests;

/// <summary>The port of Acquisition with values set by the test. A change is there at once: no other thread hands it over.</summary>
internal sealed class FakeTags(TimeProvider time) : ITagValues
{
    private readonly Dictionary<string, TagValue> _values = new(StringComparer.Ordinal);
    private readonly List<TagChange> _all = [];

    public void Set(TagValue value)
    {
        _values[value.Name] = value;
        _all.Add(new TagChange(_all.Count + 1, time.GetUtcNow(), value));
        _arrived.TrySetResult();
    }

    private TaskCompletionSource _arrived = new();

    public TagSnapshot Snapshot() => new(_all.Count, _values.Values.ToArray());

    public async IAsyncEnumerable<IReadOnlyList<TagChange>> Changes(
        TimeSpan window, [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken)
    {
        for (var given = _all.Count; ;)
        {
            if (given == _all.Count)
            {
                _arrived = new TaskCompletionSource();
                await _arrived.Task.WaitAsync(cancellationToken);
            }

            var batch = _all[given..];
            given = _all.Count;
            yield return batch;
        }
    }
}
