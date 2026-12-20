using Microsoft.Extensions.Configuration;
using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

public class TurbineOptionsTests
{
    // Binds the section the way the host does: appsettings.json first, then overrides (environment, command line).
    private static TurbineOptions Bind(params (string Key, string? Value)[] overrides)
    {
        var configuration = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "appsettings.json"))
            .AddInMemoryCollection(overrides.Select(o => KeyValuePair.Create(o.Key, o.Value)))
            .Build();
        var options = new TurbineOptions();
        configuration.GetSection(TurbineOptions.SectionName).Bind(options);
        return options;
    }

    [Fact]
    public void The_shipped_appsettings_has_two_valid_types_and_plays_3_6_MW_by_default()
    {
        var options = Bind();

        Assert.True(options.IsValid());
        Assert.True(options.HasValidTypes());
        Assert.True(options.HasSelectedType());
        Assert.Equal(["3.6MW", "4.2MW"], options.Types.Keys.Order());
        Assert.Equal(3600, options.SelectedType.RatedPowerKw);
    }

    [Theory]
    [InlineData("4.2MW")]
    [InlineData("4.2mw")]    // configuration keys ignore case, so the type name does too
    public void Simulator_Turbine_Type_selects_another_type(string type)
    {
        var options = Bind(("Simulator:Turbine:Type", type));

        Assert.True(options.HasSelectedType());
        Assert.Equal(4200, options.SelectedType.RatedPowerKw);
    }

    [Fact]
    public void The_default_id_is_WTG01_and_the_farm_list_can_set_another()
    {
        Assert.Equal("WTG01", Bind().Id);
        Assert.Equal("WTG07", Bind(("Simulator:Turbine:Id", "WTG07")).Id);
    }

    [Theory]
    [InlineData("WTG01", true)]
    [InlineData("T-100", true)]
    [InlineData("", false)]                                   // no name
    [InlineData("WTG 01", false)]                             // a space would break log and file names
    [InlineData("../WTG01", false)]                           // the launcher builds a log path from it
    [InlineData("WTG-0123456789-0123456789-0123456", false)]  // 33 characters
    public void The_id_is_checked_at_start(string id, bool valid)
    {
        Assert.Equal(valid, Bind(("Simulator:Turbine:Id", id)).IsValid());
    }

    [Fact]
    public void An_unknown_type_is_rejected()
    {
        Assert.False(Bind(("Simulator:Turbine:Type", "5MW")).HasSelectedType());
    }

    [Theory]
    [InlineData("RatedPowerKw", "0")]
    [InlineData("ReCutInMs", "25")]          // re cut-in must be below cut-out
    [InlineData("ReCutInMs", "3")]           // and above cut-in
    [InlineData("PowerTable", "../secrets")] // the name becomes a path: it must not leave the folder
    [InlineData("PowerTable", "")]
    public void A_broken_type_entry_is_rejected(string field, string value)
    {
        Assert.False(Bind(($"Simulator:Turbine:Types:4.2MW:{field}", value)).HasValidTypes());
    }
}
