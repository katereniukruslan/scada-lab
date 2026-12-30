using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using ScadaLab.Acquisition;
using ScadaLab.Operations.OverPower;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.Tests;

// On the shipped farm settings: WTG05 is a 4.2 MW turbine, its maximum is 4,620 kW.
public class OverPowerTests
{
    private static TagValue Assess(double? kw, DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None)
    {
        var configuration = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", "appsettings.Farm.json"))
            .Build();
        using var services = new ServiceCollection().AddPlantStructure(configuration).BuildServiceProvider();
        var turbine = services.GetRequiredService<TurbinePowerCurves>().Turbines.Single(t => t.Id == "WTG05");
        DateTimeOffset? time = kw is null ? null : new DateTimeOffset(2026, 12, 24, 10, 0, 0, TimeSpan.Zero);
        return OverPowerRules.Assess(turbine, new("WTG05.ActivePower", kw, "kW", "TurbineGateway", quality, reason, time, time));
    }

    [Theory]
    [InlineData(-20, 0)]
    [InlineData(4200, 0)]
    [InlineData(4201, 1)]
    [InlineData(4620, 1)]
    [InlineData(5000, 2)]
    public void Above_rated_is_a_warning_above_the_maximum_is_critical(double kw, double level)
    {
        var tag = Assess(kw);

        Assert.Equal(("WTG05.OverPower", level), (tag.Name, tag.Value));
    }

    [Fact]
    public void An_unreliable_power_makes_the_level_unreliable() =>
        Assert.Equal(DataQuality.Bad, Assess(5000, DataQuality.Bad, QualityReason.CommFailure).Quality);

    [Fact]
    public void Without_a_power_there_is_no_level() =>
        Assert.Null(Assess(null, DataQuality.Bad, QualityReason.NoDataYet).Value);
}
