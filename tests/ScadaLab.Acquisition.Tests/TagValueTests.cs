namespace ScadaLab.Acquisition.Tests;

// ADR-0002 invariants that the constructor enforces: an invalid TagValue cannot be created.
public class TagValueTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 13, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void No_data_yet_is_Bad_without_value_and_timestamps()
    {
        var value = TagValue.NoDataYet("WTG01.ActivePower", "kW", "WTG01");

        Assert.Null(value.Value);
        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.NoDataYet, value.Reason);
        Assert.Null(value.SourceTimestamp);
        Assert.Null(value.ReceivedTimestamp);
    }

    [Theory]
    [InlineData(DataQuality.Good, QualityReason.None)]
    [InlineData(DataQuality.Uncertain, QualityReason.DeviceStale)]
    public void TAG_1_no_value_must_be_Bad(DataQuality quality, QualityReason reason)
    {
        Assert.Throws<ArgumentException>(() => new TagValue("T", null, "kW", "WTG01", quality, reason, null, null));
    }

    [Theory]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    [InlineData(double.NegativeInfinity)]
    public void TAG_3_value_is_never_NaN_or_infinity(double value)
    {
        Assert.Throws<ArgumentException>(() => new TagValue("T", value, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, T0, T0));
    }

    [Fact]
    public void TAG_4_a_value_needs_both_timestamps()
    {
        Assert.Throws<ArgumentException>(() => new TagValue("T", 1.0, "kW", "WTG01", DataQuality.Good, QualityReason.None, null, T0));
        Assert.Throws<ArgumentException>(() => new TagValue("T", 1.0, "kW", "WTG01", DataQuality.Good, QualityReason.None, T0, null));
    }

    [Fact]
    public void TAG_4_no_value_has_no_timestamps()
    {
        Assert.Throws<ArgumentException>(() => new TagValue("T", null, "kW", "WTG01", DataQuality.Bad, QualityReason.CommFailure, T0, T0));
    }

    [Fact]
    public void TAG_6_timestamps_are_UTC()
    {
        var warsawWinter = new DateTimeOffset(2026, 12, 13, 13, 0, 0, TimeSpan.FromHours(1));

        Assert.Throws<ArgumentException>(() => new TagValue("T", 1.0, "kW", "WTG01", DataQuality.Good, QualityReason.None, warsawWinter, T0));
        Assert.Throws<ArgumentException>(() => new TagValue("T", 1.0, "kW", "WTG01", DataQuality.Good, QualityReason.None, T0, warsawWinter));
    }

    [Theory]
    [InlineData(DataQuality.Good, QualityReason.CommFailure)]
    [InlineData(DataQuality.Uncertain, QualityReason.None)]
    [InlineData(DataQuality.Bad, QualityReason.None)]
    public void TAG_7_Good_goes_with_reason_None_and_only_with_it(DataQuality quality, QualityReason reason)
    {
        Assert.Throws<ArgumentException>(() => new TagValue("T", 1.0, "kW", "WTG01", quality, reason, T0, T0));
    }

    [Fact]
    public void A_valid_value_is_created()
    {
        var value = new TagValue("WTG01.ActivePower", 1026.46, "kW", "WTG01", DataQuality.Good, QualityReason.None, T0, T0);

        Assert.Equal(1026.46, value.Value);
    }
}
