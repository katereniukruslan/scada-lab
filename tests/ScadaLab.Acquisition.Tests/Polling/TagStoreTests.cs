using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.Tests.Polling;

// ADR-0006: a snapshot carries the sequence number of exactly the values in it; report by exception (Deviations 2026-12-14).
// E1–E9: the examples table of the SignalR step.
public class TagStoreTests
{
    private const string Power = "WTG01.ActivePower";
    private static readonly DateTimeOffset T0 = new(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(5);

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);

    private static TagValue Good(double value, double at, string name = Power) =>
        new(name, value, "kW", "WTG01", DataQuality.Good, QualityReason.None, At(at), At(at));

    private static TagValue LostLink(double value, double at) =>
        new(Power, value, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, At(at), At(at));

    [Fact]
    public void An_empty_store_is_at_sequence_0_with_no_tags()
    {
        var snapshot = new TagStore(TimeProvider.System).Snapshot();

        Assert.Equal(0, snapshot.Sequence);
        Assert.Empty(snapshot.Tags);
    }

    [Fact]
    public void E1_E2_the_first_value_and_the_first_reading_are_changes()
    {
        var store = new TagStore(TimeProvider.System);

        store.Set(TagValue.NoDataYet(Power, "kW", "WTG01"));
        store.Set(Good(1026.46, 1));

        var snapshot = store.Snapshot();
        Assert.Equal(2, snapshot.Sequence);
        Assert.Equal(1026.46, Assert.Single(snapshot.Tags).Value);
    }

    [Fact]
    public void E3_the_same_value_read_again_is_no_change_and_keeps_the_time_it_first_appeared()
    {
        var store = new TagStore(TimeProvider.System);
        store.Set(Good(1026.46, 1));

        store.Set(Good(1026.46, 2));

        var snapshot = store.Snapshot();
        Assert.Equal(1, snapshot.Sequence);
        Assert.Equal(At(1), Assert.Single(snapshot.Tags).SourceTimestamp);
    }

    [Fact]
    public void E4_a_lost_link_is_a_change_even_with_the_same_value()
    {
        var store = new TagStore(TimeProvider.System);
        store.Set(Good(1026.46, 1));

        store.Set(LostLink(1026.46, 1));

        Assert.Equal(2, store.Snapshot().Sequence);
        Assert.Equal(DataQuality.Bad, store.Snapshot().Tags[0].Quality);
    }

    [Fact]
    public void E5_the_same_Bad_again_is_no_change()
    {
        var store = new TagStore(TimeProvider.System);
        store.Set(LostLink(1026.46, 1));

        store.Set(LostLink(1026.46, 1));

        Assert.Equal(1, store.Snapshot().Sequence);
    }

    [Fact]
    public void E6_the_link_coming_back_is_a_change()
    {
        var store = new TagStore(TimeProvider.System);
        store.Set(LostLink(1026.46, 1));

        store.Set(Good(1026.46, 5));

        Assert.Equal(2, store.Snapshot().Sequence);
        Assert.Equal(DataQuality.Good, store.Snapshot().Tags[0].Quality);
    }

    [Fact]
    public async Task E7_a_subscriber_gets_every_change_in_sequence_order_and_no_repeats()
    {
        var store = new TagStore(TimeProvider.System);
        using var cancellation = new CancellationTokenSource(Wait);
        var changes = store.Changes(TimeSpan.Zero, cancellation.Token).GetAsyncEnumerator(cancellation.Token);
        var first = changes.MoveNextAsync(); // Starts the subscription.

        store.Set(Good(1, 1));
        store.Set(Good(1, 2)); // E3: no change, not published.
        store.Set(Good(2, 3));
        store.Set(LostLink(2, 3));

        Assert.True(await first);
        var received = new List<TagChange>(changes.Current);
        while (received.Count < 3 && await changes.MoveNextAsync())
        {
            received.AddRange(changes.Current);
        }

        Assert.Equal([1L, 2L, 3L], received.Select(c => c.Sequence));
        Assert.Equal([1.0, 2.0, 2.0], received.Select(c => c.Value.Value));
        await changes.DisposeAsync();
    }

    [Fact]
    public async Task E8_two_subscribers_get_the_same_changes()
    {
        var store = new TagStore(TimeProvider.System);
        using var cancellation = new CancellationTokenSource(Wait);
        var a = store.Changes(TimeSpan.Zero, cancellation.Token).GetAsyncEnumerator(cancellation.Token);
        var b = store.Changes(TimeSpan.Zero, cancellation.Token).GetAsyncEnumerator(cancellation.Token);
        var nextA = a.MoveNextAsync();
        var nextB = b.MoveNextAsync();

        store.Set(Good(1, 1));

        Assert.True(await nextA);
        Assert.True(await nextB);
        Assert.Equal(a.Current, b.Current);
        await a.DisposeAsync();
        await b.DisposeAsync();
    }

    [Fact]
    public async Task E9_a_subscriber_that_stopped_gets_nothing_and_does_not_hold_up_the_others()
    {
        var store = new TagStore(TimeProvider.System);
        using var stayed = new CancellationTokenSource(Wait);
        using var left = new CancellationTokenSource();
        var staying = store.Changes(TimeSpan.Zero, stayed.Token).GetAsyncEnumerator(stayed.Token);
        var leaving = store.Changes(TimeSpan.Zero, left.Token).GetAsyncEnumerator(left.Token);
        var nextStaying = staying.MoveNextAsync();
        var nextLeaving = leaving.MoveNextAsync();

        await left.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(async () => await nextLeaving);
        await leaving.DisposeAsync();
        store.Set(Good(1, 1));

        Assert.True(await nextStaying);
        Assert.Equal(1, Assert.Single(staying.Current).Sequence);
        await staying.DisposeAsync();
    }

    [Fact]
    public async Task Changes_within_the_window_come_as_one_batch()
    {
        var store = new TagStore(TimeProvider.System);
        using var cancellation = new CancellationTokenSource(Wait);
        var changes = store.Changes(TimeSpan.FromMilliseconds(300), cancellation.Token).GetAsyncEnumerator(cancellation.Token);
        var first = changes.MoveNextAsync(); // Starts the subscription.

        store.Set(Good(1, 1));
        store.Set(Good(5, 1, "WTG02.ActivePower"));
        store.Set(Good(2, 2));

        Assert.True(await first);
        Assert.Equal([1L, 2L, 3L], changes.Current.Select(c => c.Sequence));
        await changes.DisposeAsync();
    }

    [Fact]
    public void Tags_are_ordered_by_name()
    {
        var store = new TagStore(TimeProvider.System);

        store.Set(Good(2, 1, "WTG02.ActivePower"));
        store.Set(Good(3, 1, "WTG01.WindSpeed"));
        store.Set(Good(1, 1, "WTG01.ActivePower"));

        Assert.Equal(
            ["WTG01.ActivePower", "WTG01.WindSpeed", "WTG02.ActivePower"],
            store.Snapshot().Tags.Select(t => t.Name));
    }

    [Fact]
    public void A_snapshot_does_not_change_after_later_writes()
    {
        var store = new TagStore(TimeProvider.System);
        store.Set(Good(1, 1));

        var before = store.Snapshot();
        store.Set(Good(2, 2));

        Assert.Equal(1, before.Sequence);
        Assert.Equal(1, Assert.Single(before.Tags).Value);
    }
}
