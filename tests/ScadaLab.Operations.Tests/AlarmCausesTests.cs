using ScadaLab.Acquisition;
using ScadaLab.Operations.Alarms;

namespace ScadaLab.Operations.Tests;

public class AlarmCausesTests
{
    private static readonly DateTimeOffset Time = new(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);

    private static TagValue Tag(double value, QualityReason reason)
    {
        var quality = reason switch
        {
            QualityReason.None => DataQuality.Good,
            QualityReason.DeviceStale => DataQuality.Uncertain,
            _ => DataQuality.Bad,
        };
        return new("WTG05.OverPower", value, "", "TurbineGateway", quality, reason, Time, Time);
    }

    [Theory]
    [InlineData(QualityReason.None, 2)]
    [InlineData(QualityReason.CommFailure, null)]
    [InlineData(QualityReason.DeviceUnreachable, null)]
    [InlineData(QualityReason.DeviceStale, null)]
    public void Only_a_current_value_says_whether_there_is_too_much_power(QualityReason reason, int? level) =>
        Assert.Equal(level, AlarmCauses.OverPower(Tag(2, reason)));

    [Fact]
    public void A_value_with_an_unreadable_heartbeat_is_real() =>
        Assert.Equal(2, AlarmCauses.OverPower(new("WTG05.OverPower", 2, "", "WTG05", DataQuality.Uncertain, QualityReason.ConfigError, Time, Time)));

    [Fact]
    public void Without_a_value_nobody_knows() =>
        Assert.Null(AlarmCauses.OverPower(TagValue.NoDataYet("WTG05.OverPower", "", "WTG05")));

    [Theory]
    [InlineData(QualityReason.None, 0)]
    [InlineData(QualityReason.CommFailure, 1)]
    [InlineData(QualityReason.DeviceUnreachable, 1)]
    [InlineData(QualityReason.DeviceStale, 1)]
    [InlineData(QualityReason.ConfigError, 0)]
    [InlineData(QualityReason.InvalidValue, 0)]
    [InlineData(QualityReason.NoDataYet, null)]
    [InlineData(QualityReason.InternalError, null)]
    [InlineData(QualityReason.SourceError, null)]
    public void No_data_from_a_turbine_read_directly(QualityReason reason, int? level) =>
        Assert.Equal(level, AlarmCauses.NoData(Tag(0, reason), sharedSource: false));

    [Fact]
    public void M10_a_silent_gateway_is_one_alarm_and_not_one_for_each_turbine()
    {
        TagValue[] tags = [.. Enumerable.Repeat(Tag(0, QualityReason.CommFailure), 8)];

        Assert.Equal(1, AlarmCauses.SourceSilent(tags));
        Assert.All(tags, tag => Assert.Null(AlarmCauses.NoData(tag, sharedSource: true)));
    }

    [Fact]
    public void A_turbine_lost_behind_a_working_gateway_is_its_own_alarm()
    {
        var lost = Tag(0, QualityReason.DeviceUnreachable);

        Assert.Equal(1, AlarmCauses.NoData(lost, sharedSource: true));
        Assert.Equal(0, AlarmCauses.SourceSilent([lost, Tag(0, QualityReason.None)]));
    }

    [Fact]
    public void Before_the_first_poll_nobody_knows_about_the_source() =>
        Assert.Null(AlarmCauses.SourceSilent([Tag(0, QualityReason.NoDataYet)]));
}
