using ScadaLab.TurbineGateway;

namespace ScadaLab.TurbineGateway.Tests;

public class GatewayOptionsTests
{
    private static GatewayOptions Valid() => new()
    {
        Port = 4840,
        Host = "localhost",
        Modbus = new()
        {
            Turbines =
            [
                new() { Id = "WTG01", Host = "localhost", Port = 5020 },
                new() { Id = "WTG02", Host = "localhost", Port = 5021 },
            ],
        },
    };

    [Fact]
    public void A_list_of_turbines_with_unique_ids_is_valid() => Assert.True(Valid().IsValid());

    [Fact]
    public void A_gateway_without_turbines_is_invalid()
    {
        var options = Valid();
        options.Modbus.Turbines.Clear();
        Assert.False(options.IsValid());
    }

    [Fact]
    public void Two_turbines_with_the_same_id_are_invalid_regardless_of_case()
    {
        // The id becomes a browse name: two folders with one name would make a browse path ambiguous.
        var options = Valid();
        options.Modbus.Turbines[1].Id = "wtg01";
        Assert.False(options.IsValid());
    }

    [Theory]
    [InlineData("")]
    [InlineData("WTG 01")]
    [InlineData("WTG/01")]
    public void A_turbine_id_outside_letters_digits_and_dash_is_invalid(string id)
    {
        var options = Valid();
        options.Modbus.Turbines[0].Id = id;
        Assert.False(options.IsValid());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(65536)]
    public void A_port_outside_1_to_65535_is_invalid(int port)
    {
        var server = Valid();
        server.Port = port;
        Assert.False(server.IsValid());

        var turbine = Valid();
        turbine.Modbus.Turbines[0].Port = port;
        Assert.False(turbine.IsValid());
    }
}
