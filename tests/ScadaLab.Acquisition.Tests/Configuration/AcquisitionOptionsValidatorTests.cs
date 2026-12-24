using ScadaLab.Acquisition.Configuration;
using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.OpcUa;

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
    public void A_device_called_all_is_rejected_because_that_topic_means_all_tags()
    {
        Assert.Single(Errors(o => o.Modbus.Devices[0].Tags[0].Name = "all.ActivePower"));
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

    private static OpcUaServerOptions Gateway() => new()
    {
        Name = "TurbineGateway",
        EndpointUrl = "opc.tcp://localhost:4840",
        NamespaceUri = "urn:scada-lab:turbine-gateway",
        Tags = [new OpcUaPointBinding { Name = "WTG02.ActivePower", Unit = "kW", BrowsePath = "Turbines/WTG02/ActivePower" }],
    };

    [Fact]
    public void An_OPC_UA_server_alone_is_enough()
    {
        Assert.Empty(Errors(o =>
        {
            o.Modbus.Devices.Clear();
            o.OpcUa.Servers.Add(Gateway());
        }));
    }

    [Fact]
    public void A_tag_name_is_unique_across_protocols()
    {
        var gateway = Gateway();
        gateway.Tags[0].Name = "WTG01.ActivePower";

        Assert.Single(Errors(o => o.OpcUa.Servers.Add(gateway)));
    }

    [Theory]
    [InlineData("http://localhost:4840")]
    [InlineData("localhost:4840")]
    [InlineData("")]
    public void An_endpoint_that_is_not_opc_tcp_is_rejected(string url)
    {
        var gateway = Gateway();
        gateway.EndpointUrl = url;

        Assert.Single(Errors(o => o.OpcUa.Servers.Add(gateway)));
    }

    [Fact]
    public void A_server_without_a_namespace_is_rejected()
    {
        var gateway = Gateway();
        gateway.NamespaceUri = " ";

        Assert.Single(Errors(o => o.OpcUa.Servers.Add(gateway)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Turbines//ActivePower")]
    [InlineData("/Turbines/WTG02/ActivePower")]
    public void A_broken_browse_path_is_rejected(string path)
    {
        var gateway = Gateway();
        gateway.Tags[0].BrowsePath = path;

        Assert.Single(Errors(o => o.OpcUa.Servers.Add(gateway)));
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

    [Fact]
    public void H8_two_sources_with_one_name_are_rejected()
    {
        // The HMI finds the tags of a silent source by its name (ADR-0002, D9).
        var error = Assert.Single(Errors(o =>
        {
            var twin = Valid().Modbus.Devices[0];
            twin.Tags[0].Name = "WTG02.ActivePower";
            o.Modbus.Devices.Add(twin);
        }));

        Assert.Contains("configured twice", error, StringComparison.Ordinal);
    }
}
