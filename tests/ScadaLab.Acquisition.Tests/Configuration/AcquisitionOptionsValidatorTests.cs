using ScadaLab.Acquisition.Configuration;
using ScadaLab.Acquisition.Modbus;

namespace ScadaLab.Acquisition.Tests.Configuration;

public class AcquisitionOptionsValidatorTests
{
    private static AcquisitionOptions Valid() => new()
    {
        Modbus = new ModbusOptions
        {
            Devices =
            [
                new ModbusDeviceOptions
                {
                    Name = "WTG01",
                    Host = "localhost",
                    Port = 5020,
                    Tags = [new ModbusPointBinding { Name = "WTG01.ActivePower", Unit = "kW", Address = 0 }],
                },
            ],
        },
    };

    private static List<string> Errors(Action<AcquisitionOptions> change)
    {
        var options = Valid();
        change(options);
        return AcquisitionOptionsValidator.Errors(options).ToList();
    }

    [Fact]
    public void The_stage_0_configuration_is_valid()
    {
        Assert.Empty(AcquisitionOptionsValidator.Errors(Valid()));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(65536)]
    public void Port_outside_the_TCP_range_is_rejected(int port)
    {
        Assert.Single(Errors(o => o.Modbus.Devices[0].Port = port));
    }

    [Fact]
    public void Zero_timeout_is_rejected_because_the_library_would_otherwise_wait_forever()
    {
        Assert.Single(Errors(o => o.Modbus.Devices[0].RequestTimeout = TimeSpan.Zero));
    }

    [Fact]
    public void A_tag_configured_twice_is_rejected()
    {
        Assert.Single(Errors(o => o.Modbus.Devices[0].Tags.Add(new ModbusPointBinding { Name = "WTG01.ActivePower", Unit = "kW" })));
    }

    [Fact]
    public void An_unknown_word_order_is_rejected()
    {
        Assert.Single(Errors(o => o.Modbus.Devices[0].Tags[0].WordOrder = (WordOrder)42));
    }

    [Fact]
    public void No_devices_is_rejected()
    {
        Assert.Single(Errors(o => o.Modbus.Devices.Clear()));
    }

    [Fact]
    public void Every_problem_is_listed_not_only_the_first()
    {
        var errors = Errors(o =>
        {
            o.Modbus.Devices[0].Host = "";
            o.Modbus.Devices[0].Port = 0;
            o.Quality = o.Quality with { CommLossAfter = TimeSpan.Zero };
        });

        Assert.Equal(3, errors.Count);
    }
}
