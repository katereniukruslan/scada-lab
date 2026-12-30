namespace ScadaLab.PlantStructure.Tests;

public class PlantStructureOptionsValidatorTests
{
    private static List<PowerCurvePointOptions> Curve(double ratedKw) =>
        [new() { WindSpeedMs = 3, PowerKw = 0 }, new() { WindSpeedMs = 25, PowerKw = ratedKw }];

    private static List<string> Errors(Action<PlantStructureOptions> change)
    {
        var options = new PlantStructureOptions
        {
            Name = "Demo wind farm",
            Substation = new()
            {
                Id = "SUB1",
                VoltageLevels =
                [
                    new() { Id = "110kV", NominalVoltageKv = 110 },
                    new() { Id = "35kV", NominalVoltageKv = 35, BusbarSections = [new() { Id = "BB1" }] },
                ],
                PowerTransformers = [new() { Id = "T1", Ends = [new() { VoltageLevel = "110kV" }, new() { VoltageLevel = "35kV" }] }],
            },
            WindTurbineTypes =
            [
                new() { Id = "3.6MW", RatedPowerKw = 3600, MaxPowerKw = 3960, CutInWindSpeedMs = 3, CutOutWindSpeedMs = 25, PowerCurve = Curve(3600) },
                new() { Id = "4.2MW", RatedPowerKw = 4200, MaxPowerKw = 4620, CutInWindSpeedMs = 3, CutOutWindSpeedMs = 25, PowerCurve = Curve(4200) },
            ],
            Feeders =
            [
                new() { Id = "A", BusbarSection = "BB1", WindTurbines = [new() { Id = "WTG01", Type = "3.6MW" }] },
                new() { Id = "B", BusbarSection = "BB1", WindTurbines = [new() { Id = "WTG02", Type = "4.2MW" }] },
            ],
        };
        change(options);
        return PlantStructureOptionsValidator.Errors(options).ToList();
    }

    [Fact]
    public void A_substation_and_two_feeders_are_valid() => Assert.Empty(Errors(_ => { }));

    [Fact]
    public void No_structure_at_all_is_rejected() => Assert.NotEmpty(PlantStructureOptionsValidator.Errors(new()));

    [Fact]
    public void One_turbine_on_two_feeders_is_rejected() => Assert.Single(Errors(o => o.Feeders[1].WindTurbines[0].Id = "WTG01"));

    [Fact]
    public void An_id_names_one_thing_in_the_whole_station() => Assert.Single(Errors(o => o.Feeders[0].Id = "T1"));

    [Fact]
    public void A_feeder_without_turbines_is_rejected() => Assert.Single(Errors(o => o.Feeders[0].WindTurbines.Clear()));

    [Fact]
    public void A_feeder_of_an_unknown_busbar_is_rejected() => Assert.Single(Errors(o => o.Feeders[0].BusbarSection = "BB9"));

    [Fact]
    public void A_transformer_to_an_unknown_voltage_level_is_rejected() =>
        Assert.Single(Errors(o => o.Substation.PowerTransformers[0].Ends[0].VoltageLevel = "220kV"));

    [Fact]
    public void A_transformer_with_one_winding_is_rejected() =>
        Assert.Single(Errors(o => o.Substation.PowerTransformers[0].Ends.RemoveAt(0)));

    [Fact]
    public void An_id_with_a_dot_is_rejected_because_no_tag_could_belong_to_it() =>
        Assert.Single(Errors(o => o.Feeders[0].WindTurbines[0].Id = "WTG.01"));

    [Fact]
    public void A_turbine_of_an_unknown_type_is_rejected() =>
        Assert.Single(Errors(o => o.Feeders[0].WindTurbines[0].Type = "5MW"));

    [Fact]
    public void A_power_curve_must_cover_the_wind_the_turbine_works_in()
    {
        Assert.Single(Errors(o => o.WindTurbineTypes[0].PowerCurve.Clear()));
        Assert.Single(Errors(o => o.WindTurbineTypes[0].PowerCurve[0].WindSpeedMs = 4));
        Assert.Single(Errors(o => o.WindTurbineTypes[0].PowerCurve[1].WindSpeedMs = 24));
        Assert.Single(Errors(o => o.WindTurbineTypes[0].PowerCurve[1].PowerKw = 3601));
        Assert.Single(Errors(o => o.WindTurbineTypes[0].PowerCurve.Reverse()));
    }

    [Fact]
    public void One_type_described_twice_is_rejected() =>
        Assert.Single(Errors(o => o.WindTurbineTypes.Add(o.WindTurbineTypes[0])));

    [Theory]
    [InlineData(3)]
    [InlineData(2)]
    [InlineData(double.NaN)]
    public void A_turbine_must_stop_above_the_wind_it_starts_at(double cutOut) =>
        Assert.Single(Errors(o => o.WindTurbineTypes[0].CutOutWindSpeedMs = cutOut));

    [Theory]
    [InlineData(0)]
    [InlineData(-3600)]
    [InlineData(double.NaN)]
    public void Ratings_must_be_above_zero(double value)
    {
        Assert.Single(Errors(o => o.WindTurbineTypes[0].RatedPowerKw = value));
        Assert.Single(Errors(o => o.Substation.VoltageLevels[0].NominalVoltageKv = value));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(3600)]
    [InlineData(double.NaN)]
    public void The_maximum_power_is_above_the_rated_one(double value) =>
        Assert.Single(Errors(o => o.WindTurbineTypes[0].MaxPowerKw = value));
}
