using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.Tests.Polling;

// ADR-0006: a snapshot carries the version of exactly the values in it.
public class TagStoreTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);

    private static TagValue Good(string name, double value) =>
        new(name, value, "kW", DataQuality.Good, QualityReason.None, T0, T0);

    [Fact]
    public void An_empty_store_is_version_0_with_no_tags()
    {
        var snapshot = new TagStore().Snapshot();

        Assert.Equal(0, snapshot.Version);
        Assert.Empty(snapshot.Tags);
    }

    [Fact]
    public void Every_write_raises_the_version_by_one_even_for_the_same_tag()
    {
        var store = new TagStore();

        store.Set(TagValue.NoDataYet("WTG01.ActivePower", "kW"));
        store.Set(Good("WTG01.ActivePower", 1026.46));

        var snapshot = store.Snapshot();
        Assert.Equal(2, snapshot.Version);
        Assert.Equal(1026.46, Assert.Single(snapshot.Tags).Value);
    }

    [Fact]
    public void Tags_are_ordered_by_name()
    {
        var store = new TagStore();

        store.Set(Good("WTG02.ActivePower", 2));
        store.Set(Good("WTG01.WindSpeed", 3));
        store.Set(Good("WTG01.ActivePower", 1));

        Assert.Equal(
            ["WTG01.ActivePower", "WTG01.WindSpeed", "WTG02.ActivePower"],
            store.Snapshot().Tags.Select(t => t.Name));
    }

    [Fact]
    public void A_snapshot_does_not_change_after_later_writes()
    {
        var store = new TagStore();
        store.Set(Good("WTG01.ActivePower", 1));

        var before = store.Snapshot();
        store.Set(Good("WTG01.ActivePower", 2));

        Assert.Equal(1, before.Version);
        Assert.Equal(1, Assert.Single(before.Tags).Value);
    }
}
