using Microsoft.AspNetCore.Http.HttpResults;
using ScadaLab.Acquisition.Api;
using ScadaLab.Acquisition.Polling;

namespace ScadaLab.Acquisition.Tests.Api;

// ADR-0038, step 3: the snapshot takes the same selection as the hub.
public class GetTagsTests
{
    private readonly TagStore _store = new(TimeProvider.System);

    public GetTagsTests()
    {
        foreach (var name in new[] { "WTG01.ActivePower", "WTG01.WindSpeed", "WTG010.ActivePower", "WTG02.ActivePower" })
        {
            _store.Set(TagValue.NoDataYet(name, "", "TurbineGateway"));
        }
    }

    [Fact]
    public void Without_a_device_all_tags_are_returned()
    {
        Assert.Equal(4, Assert.IsType<Ok<TagSnapshotResponse>>(TelemetryApi.GetTags(null, _store).Result).Value!.Tags.Count);
    }

    [Fact]
    public void A_device_gives_only_its_tags_and_the_sequence_of_all_changes()
    {
        var snapshot = Assert.IsType<Ok<TagSnapshotResponse>>(TelemetryApi.GetTags("WTG01", _store).Result).Value!;

        Assert.Equal(["WTG01.ActivePower", "WTG01.WindSpeed"], snapshot.Tags.Select(t => t.Name));
        Assert.Equal(4, snapshot.Sequence);
    }

    [Theory]
    [InlineData("WTG99")]
    [InlineData("wtg01")]
    [InlineData("")]
    public void An_unknown_device_is_404_and_not_an_empty_list(string device)
    {
        Assert.Equal(404, Assert.IsType<ProblemHttpResult>(TelemetryApi.GetTags(device, _store).Result).StatusCode);
    }
}
