using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Protocol;
using Microsoft.Extensions.Options;
using ScadaLab.Operations.Alarms;
using ScadaLab.Operations.Alarms.Api;

namespace ScadaLab.Operations.Tests;

public sealed class AlarmResponseTests
{
    private static readonly AlarmDefinition Definition = new AlarmOptions().OverPowerOf("WTG05");
    private static readonly DateTimeOffset Raised = DateTimeOffset.UnixEpoch;

    [Theory]
    [InlineData(AlarmState.Unacknowledged, false)]
    [InlineData(AlarmState.Acknowledged, false)]
    [InlineData(AlarmState.ReturnedUnacknowledged, true)]
    public void Rest_and_hub_send_the_same_occurrence_and_only_a_return_has_an_end(AlarmState state, bool ended)
    {
        // ALARM-3: an ended occurrence stays visible until acknowledgement.
        var alarm = Occurrence(state, ended);
        var list = AlarmListResponse.From(new AlarmSnapshot(8, [(Definition, alarm)]));
        var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        json.Converters.Add(new JsonStringEnumConverter());
        var rest = JsonSerializer.SerializeToElement(list, json);

        var options = new JsonHubProtocolOptions();
        options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        var protocol = new JsonHubProtocol(Options.Create(options));
        var frame = protocol.GetMessageBytes(new InvocationMessage(nameof(IAlarmsClient.AlarmsChanged), [list]));
        using var hub = JsonDocument.Parse(frame[..^1]); // SignalR ends a JSON frame with a record separator.
        Assert.True(JsonElement.DeepEquals(rest, hub.RootElement.GetProperty("arguments")[0]));

        var item = rest.GetProperty("alarms")[0];
        Assert.Equal(state.ToString(), item.GetProperty("state").GetString());
        Assert.Equal(Definition.Id, item.GetProperty("id").GetString());
        Assert.Equal(7, item.GetProperty("number").GetInt64());
        Assert.Equal(Raised, item.GetProperty("raisedAt").GetDateTimeOffset());
        Assert.Equal(ended, item.TryGetProperty("endedAt", out var end));
        if (ended) Assert.Equal(Raised.AddMinutes(1), end.GetDateTimeOffset());
    }

    [Theory]
    [InlineData(AlarmState.Normal, false)]
    [InlineData(AlarmState.Normal, true)]
    [InlineData(AlarmState.Unacknowledged, true)]
    [InlineData(AlarmState.Acknowledged, true)]
    [InlineData(AlarmState.ReturnedUnacknowledged, false)]
    public void Rejects_states_that_do_not_belong_in_the_current_list(AlarmState state, bool ended) =>
        Assert.Throws<InvalidOperationException>(() => AlarmResponse.From(Definition, Occurrence(state, ended)));

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Internal_counters_cannot_be_published(long invalid)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => AlarmListResponse.From(new AlarmSnapshot(invalid, [])));
        var alarm = Occurrence(AlarmState.Unacknowledged, false) with { Number = invalid };
        Assert.Throws<ArgumentOutOfRangeException>(() => AlarmResponse.From(Definition, alarm));
    }

    [Fact]
    public void The_server_preserves_the_full_positive_long_range()
    {
        var alarm = Occurrence(AlarmState.Unacknowledged, false) with { Number = long.MaxValue };
        var list = AlarmListResponse.From(new AlarmSnapshot(long.MaxValue, [(Definition, alarm)]));
        var json = JsonSerializer.SerializeToElement(list, JsonSerializerOptions.Web);
        Assert.Equal(long.MaxValue, json.GetProperty("sequence").GetInt64());
        Assert.Equal(long.MaxValue, json.GetProperty("alarms")[0].GetProperty("number").GetInt64());
    }

    private static Alarm Occurrence(AlarmState state, bool ended) =>
        Alarm.Restore(Definition, state, state == AlarmState.Normal ? 0 : 1, 7, Raised, ended ? Raised.AddMinutes(1) : null);
}
