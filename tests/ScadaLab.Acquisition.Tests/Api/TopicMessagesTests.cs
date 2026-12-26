using ScadaLab.Acquisition.Api;

namespace ScadaLab.Acquisition.Tests.Api;

// ADR-0038, steps 2 and 3: one message per topic for the changes of a window.
public class TopicMessagesTests
{
    private static readonly DateTimeOffset At = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);

    private readonly TopicMessages _topics = new();

    private static TagChange Change(long sequence, string name, double value) =>
        new(sequence, At, new TagValue(name, value, "kW", "TurbineGateway", DataQuality.Good, QualityReason.None, At, At));

    private TagsChangedMessage? Next(string topic, params TagChange[] changes) =>
        _topics.Next(changes).SingleOrDefault(m => m.Topic == topic);

    [Fact]
    public void A_batch_goes_to_all_and_to_each_device_with_only_its_tags()
    {
        var messages = _topics.Next([Change(11, "WTG01.ActivePower", 1), Change(12, "WTG02.ActivePower", 2), Change(13, "WTG01.WindSpeed", 3)]);

        Assert.Equal(["all", "WTG01", "WTG02"], messages.Select(m => m.Topic));
        Assert.Equal([3, 2, 1], messages.Select(m => m.Changes.Count));
        Assert.Equal([13L, 13L, 12L], messages.Select(m => m.Sequence));
        Assert.All(messages, m => Assert.Equal(10, m.Previous));
    }

    [Fact]
    public void Changes_of_other_devices_do_not_look_like_a_loss()
    {
        Next("WTG01", Change(11, "WTG01.ActivePower", 1));
        Assert.Null(Next("WTG01", Change(12, "WTG02.ActivePower", 2), Change(13, "WTG02.ActivePower", 3)));

        var message = Next("WTG01", Change(14, "WTG01.ActivePower", 4))!;

        Assert.Equal(11, message.Previous); // the last one of WTG01, not 13
        Assert.Equal(14, message.Sequence);
    }

    [Fact]
    public void A_device_seen_for_the_first_time_starts_where_the_stream_began()
    {
        Next("WTG01", Change(11, "WTG01.ActivePower", 1));

        Assert.Equal(10, Next("WTG02", Change(12, "WTG02.ActivePower", 2))!.Previous);
    }

    [Fact]
    public void A_tag_that_changed_twice_is_sent_once_with_its_last_value()
    {
        var message = Next("all", Change(11, "WTG01.ActivePower", 1), Change(12, "WTG02.ActivePower", 2), Change(13, "WTG01.ActivePower", 3))!;

        Assert.Equal(13, message.Sequence);
        Assert.Equal(2, message.Changes.Count);
        Assert.Equal(3, Assert.Single(message.Changes, c => c.Name == "WTG01.ActivePower").Value);
    }

    [Fact]
    public void A_tag_without_a_device_is_only_in_all()
    {
        Assert.Equal(["all"], _topics.Next([Change(1, "PlantPower", 1)]).Select(m => m.Topic));
    }
}
