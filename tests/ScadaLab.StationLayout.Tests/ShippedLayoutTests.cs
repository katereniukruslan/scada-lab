using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Acquisition;

namespace ScadaLab.StationLayout.Tests;

// The layout and the tags are two lists written by hand: in the settings we ship they must agree.
public class ShippedLayoutTests
{
    private static ServiceProvider Load(string environment)
    {
        var configuration = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", $"appsettings.{environment}.json"))
            .Build();
        return new ServiceCollection().AddStationLayout(configuration).AddAcquisition(configuration).BuildServiceProvider();
    }

    [Theory]
    [InlineData("Farm")]
    [InlineData("Development")]
    public void Every_turbine_has_tags_and_every_device_is_in_the_layout(string environment)
    {
        using var services = Load(environment);

        var gaps = LayoutGaps.Between(
            services.GetRequiredService<StationLayoutResponse>(), services.GetRequiredService<AcquiredDevices>().Names);

        Assert.Empty(gaps.WithoutTags);
        Assert.Empty(gaps.NotInLayout);
    }

    [Fact]
    public void The_farm_is_the_31_2_MW_of_the_concept_in_the_order_of_its_cables()
    {
        using var services = Load("Farm");

        var layout = services.GetRequiredService<StationLayoutResponse>();

        Assert.Equal(["A", "B"], layout.Feeders.Select(f => f.Id));
        Assert.Equal(["WTG05", "WTG06", "WTG07", "WTG08"], layout.Feeders[1].WindTurbines.Select(t => t.Id));
        var ratedPowerKw = layout.WindTurbineTypes.ToDictionary(t => t.Id, t => t.RatedPowerKw);
        Assert.Equal(31_200, layout.Feeders.SelectMany(f => f.WindTurbines).Sum(t => ratedPowerKw[t.Type]));
    }

    [Fact]
    public void Gaps_name_what_is_missing_on_each_side()
    {
        using var services = Load("Development"); // only WTG01

        var gaps = LayoutGaps.Between(services.GetRequiredService<StationLayoutResponse>(), ["WTG02"]);

        Assert.Equal(["WTG01"], gaps.WithoutTags);
        Assert.Equal(["WTG02"], gaps.NotInLayout);
    }
}
