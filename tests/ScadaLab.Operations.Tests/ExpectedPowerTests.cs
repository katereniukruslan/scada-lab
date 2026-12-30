using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.Operations.ExpectedPower;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations.Tests;

// On the shipped farm settings: WTG01 is a 3.6 MW turbine.
public class ExpectedPowerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 24, 10, 0, 0, TimeSpan.Zero);

    private static ServiceProvider Load(params (string Key, string Value)[] settings)
    {
        var configuration = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", "appsettings.Farm.json"))
            .AddInMemoryCollection(settings.Select(s => KeyValuePair.Create(s.Key, (string?)s.Value)))
            .Build();
        var services = new ServiceCollection().AddLogging();
        services.AddSignalR(); // the host's part: the acquisition module needs it
        return services.AddAcquisition(configuration).AddPlantStructure(configuration).AddOperations(configuration).BuildServiceProvider();
    }

    private static TagValue Tag(string name, double? value, DataQuality quality = DataQuality.Good, QualityReason reason = QualityReason.None) =>
        new($"WTG01.{name}", value, "", "TurbineGateway", quality, reason, value is null ? null : Now, value is null ? null : Now);

    private static Dictionary<string, TagValue> At(TagValue wind)
    {
        using var services = Load();
        var turbine = services.GetRequiredService<TurbinePowerCurves>().Turbines[0];
        return ExpectedPowerRules.At(turbine, wind, new ExpectedPowerOptions()).ToDictionary(t => t.Name["WTG01.".Length..]);
    }

    // The expected values are rows of the IEA table scaled to 3,600 kW (ADR-0030); the curve in the settings has ten points.
    [Theory]
    [InlineData(-0.1, 0)]
    [InlineData(2.9, 0)]
    [InlineData(5, 474.4)]
    [InlineData(7.5, 1618.6)]
    [InlineData(10, 3600)]
    [InlineData(24.9, 3600)]
    [InlineData(25, 0)]
    public void Expected_power_follows_the_curve_within_one_percent_of_the_rating(double wind, double kw) =>
        Assert.Equal(kw, At(Tag("WindSpeed", wind))["ExpectedPower"].Value!.Value, 36.0);

    [Fact]
    public void At_full_wind_the_expected_power_is_exactly_the_rating() =>
        Assert.Equal(3600, At(Tag("WindSpeed", 12))["ExpectedPower"].Value!.Value, 1e-6);

    [Fact]
    public void Fifteen_percent_below_the_expected_power_is_still_normal() =>
        Assert.Equal(3060, At(Tag("WindSpeed", 12))["ExpectedPowerMin"].Value!.Value, 1e-6);

    // [TAG-8]
    [Fact]
    public void An_unreliable_wind_makes_everything_calculated_from_it_unreliable()
    {
        var tags = At(Tag("WindSpeed", 12, DataQuality.Bad, QualityReason.CommFailure));

        Assert.All(tags.Values, t => Assert.Equal((DataQuality.Bad, QualityReason.CommFailure), (t.Quality, t.Reason)));
    }

    [Fact]
    public void Without_a_wind_there_is_no_expected_power_instead_of_0()
    {
        var tags = At(Tag("WindSpeed", null, DataQuality.Bad, QualityReason.NoDataYet));

        Assert.All(tags.Values, t => Assert.Null(t.Value));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("100")]
    public void A_shortfall_that_makes_no_sense_is_rejected(string percent)
    {
        using var services = Load(("Operations:ExpectedPower:AllowedShortfallPercent", percent));

        Assert.Throws<OptionsValidationException>(() => services.GetRequiredService<IOptions<ExpectedPowerOptions>>().Value);
    }

    [Fact]
    public async Task Values_from_before_the_start_and_changes_after_it_are_both_used()
    {
        await using var services = Load();
        var worker = services.GetServices<IHostedService>().OfType<TurbinePowerWorker>().Single();
        var store = services.GetRequiredService<ICalculatedTags>();
        var values = services.GetRequiredService<ITagValues>();
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(10));

        store.Set(Tag("WindSpeed", 12));
        await worker.StartAsync(stop.Token);
        await ExpectedIs(3600);

        store.Set(Tag("WindSpeed", 2));
        await ExpectedIs(0);
        await worker.StopAsync(CancellationToken.None);

        async Task ExpectedIs(double kw)
        {
            while (values.Snapshot().Tags.SingleOrDefault(t => t.Name == "WTG01.ExpectedPower")?.Value != kw)
            {
                await Task.Delay(20, stop.Token);
            }
        }
    }
}
