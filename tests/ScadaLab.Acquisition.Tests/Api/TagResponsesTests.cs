using ScadaLab.Acquisition.Api;

namespace ScadaLab.Acquisition.Tests.Api;

// The mapping from the domain value to the JSON shape loses nothing and invents nothing (architecture rule 2).
public class TagResponsesTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void No_data_yet_maps_to_null_value_and_null_timestamps_never_0()
    {
        var response = TagValueResponse.From(TagValue.NoDataYet("WTG01.ActivePower", "kW", "WTG01"));

        Assert.Null(response.Value);
        Assert.Null(response.SourceTimestamp);
        Assert.Null(response.ReceivedTimestamp);
        Assert.Equal(DataQuality.Bad, response.Quality);
        Assert.Equal(QualityReason.NoDataYet, response.Reason);
    }

    [Fact]
    public void A_Bad_value_after_a_lost_link_keeps_the_last_value_and_its_timestamps()
    {
        var lost = new TagValue("WTG01.ActivePower", 1026.46, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, T0, T0);

        var response = TagValueResponse.From(lost);

        Assert.Equal(
            new TagValueResponse("WTG01.ActivePower", 1026.46, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, T0, T0),
            response);
    }

    [Fact]
    public void A_snapshot_keeps_its_sequence_and_the_order_of_its_tags()
    {
        var snapshot = new TagSnapshot(42,
        [
            TagValue.NoDataYet("WTG01.ActivePower", "kW", "WTG01"),
            TagValue.NoDataYet("WTG01.WindSpeed", "m/s", "WTG01"),
        ]);

        var response = TagSnapshotResponse.From(snapshot);

        Assert.Equal(42, response.Sequence);
        Assert.Equal(["WTG01.ActivePower", "WTG01.WindSpeed"], response.Tags.Select(t => t.Name));
    }
}
