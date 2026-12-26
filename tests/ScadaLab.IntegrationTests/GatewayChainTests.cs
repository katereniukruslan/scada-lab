using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.Simulator.Modbus;
using ScadaLab.Simulator.Turbine;
using ScadaLab.TurbineGateway;

namespace ScadaLab.IntegrationTests;

/// <summary>Quality survives two hops (ADR-0034). The tests share one chain, so each one leaves its turbine working.</summary>
public sealed class GatewayChainTests(GatewayChain chain) : IClassFixture<GatewayChain>
{
    [Fact]
    public async Task S03_a_frozen_turbine_behind_the_gateway_is_Uncertain_and_its_neighbour_stays_Good()
    {
        await chain.UntilAsync("WTG01.ActivePower", t => t is { Quality: DataQuality.Good, Value: 3600 });
        await chain.UntilAsync("WTG02.ActivePower", t => t is { Quality: DataQuality.Good, Value: 1200 });

        chain.Wtg02.IsFrozen = true;

        var frozen = await chain.UntilAsync("WTG02.ActivePower", t => t.Quality != DataQuality.Good);
        Assert.Equal((DataQuality.Uncertain, QualityReason.DeviceStale, 1200), (frozen.Quality, frozen.Reason, frozen.Value));
        Assert.Equal(DataQuality.Good, chain.Tag("WTG01.ActivePower").Quality);

        chain.Wtg02.IsFrozen = false;
        await chain.UntilAsync("WTG02.ActivePower", t => t.Quality == DataQuality.Good);
    }

    [Fact]
    public async Task S02_a_silent_turbine_behind_the_gateway_is_unreachable_with_its_last_value()
    {
        await chain.UntilAsync("WTG02.ActivePower", t => t.Quality == DataQuality.Good);

        chain.Wtg02.GoOffline();

        var lost = await chain.UntilAsync("WTG02.ActivePower", t => t.Quality == DataQuality.Bad);
        Assert.Equal((QualityReason.DeviceUnreachable, 1200), (lost.Reason, lost.Value));
        Assert.Equal(DataQuality.Good, chain.Tag("WTG01.ActivePower").Quality);

        chain.Wtg02.GoOnline();
        await chain.UntilAsync("WTG02.ActivePower", t => t.Quality == DataQuality.Good);
    }
}

/// <summary>
/// The whole chain on loopback: two simulated turbines → Modbus TCP → the real gateway → OPC UA → the acquisition module.
/// Started once: the OPC UA server takes seconds to stop.
/// </summary>
public sealed class GatewayChain : IAsyncLifetime
{
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(20);

    private readonly Turbine _wtg01 = new(power: 3600);
    private readonly DirectoryInfo _noSettings = Directory.CreateTempSubdirectory("scada-lab-test-");
    private IHost? _gateway;
    private IHost? _scada;

    internal Turbine Wtg02 { get; } = new(power: 1200);

    public async Task InitializeAsync()
    {
        await _wtg01.StartAsync();
        await Wtg02.StartAsync();

        // The content root is an empty folder: the shipped appsettings.json would add its eight turbines.
        var port = FreePort();
        _gateway = GatewayHost.Build(
        [
            $"--contentRoot={_noSettings.FullName}",
            $"--Gateway:Port={port}",
            "--Gateway:PollPeriod=00:00:00.050",
            "--Gateway:Modbus:Turbines:0:Id=WTG01", $"--Gateway:Modbus:Turbines:0:Port={_wtg01.Port}",
            "--Gateway:Modbus:Turbines:1:Id=WTG02", $"--Gateway:Modbus:Turbines:1:Port={Wtg02.Port}",
        ]);
        await _gateway.StartAsync();

        _scada = Scada(port);
        await _scada.StartAsync();
    }

    public async Task DisposeAsync()
    {
        foreach (var host in new[] { _scada, _gateway }.OfType<IHost>())
        {
            await host.StopAsync();
            host.Dispose();
        }

        await _wtg01.DisposeAsync();
        await Wtg02.DisposeAsync();
        _noSettings.Delete(recursive: true);
    }

    private static IHost Scada(int gatewayPort)
    {
        const string server = "Acquisition:OpcUa:Servers:0";
        var settings = new Dictionary<string, string?>
        {
            [$"{server}:Name"] = "TurbineGateway",
            [$"{server}:EndpointUrl"] = $"opc.tcp://localhost:{gatewayPort}",
            [$"{server}:NamespaceUri"] = "urn:scada-lab:turbine-gateway",
            [$"{server}:PollPeriod"] = "00:00:00.200",
            [$"{server}:RequestTimeout"] = "00:00:05",
            [$"{server}:HeartbeatName"] = "Heartbeat",
            [$"{server}:Tags:0:Name"] = "WTG01.ActivePower",
            [$"{server}:Tags:0:BrowsePath"] = "Turbines/WTG01/ActivePower",
            [$"{server}:Tags:1:Name"] = "WTG02.ActivePower",
            [$"{server}:Tags:1:BrowsePath"] = "Turbines/WTG02/ActivePower",
        };
        var builder = new HostApplicationBuilder(new HostApplicationBuilderSettings { DisableDefaults = true });
        builder.Configuration.AddInMemoryCollection(settings);
        builder.Services.AddLogging();
        builder.Services.AddSignalR();
        builder.Services.AddAcquisition(builder.Configuration);
        return builder.Build();
    }

    public TagValue Tag(string name) => Snapshot().Single(t => t.Name == name);

    private IReadOnlyList<TagValue> Snapshot() => _scada!.Services.GetRequiredService<ITagValues>().Snapshot().Tags;

    public async Task<TagValue> UntilAsync(string name, Func<TagValue, bool> condition)
    {
        var deadline = DateTime.UtcNow + Wait;
        while (true)
        {
            // Before the first poll loop has started there is no tag at all.
            var tag = Snapshot().SingleOrDefault(t => t.Name == name);
            if (tag is not null && condition(tag))
            {
                return tag;
            }

            Assert.True(DateTime.UtcNow < deadline, $"Timed out; {name} is {tag?.Quality} ({tag?.Reason}), {tag?.Value}.");
            await Task.Delay(20);
        }
    }

    private static int FreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    /// <summary>The simulator's Modbus server with a controller whose heartbeat moves every 20 ms until it is frozen.</summary>
    internal sealed class Turbine : IAsyncDisposable
    {
        private readonly CancellationTokenSource _stopping = new();
        private readonly double _power;
        private readonly ModbusDevice _device;
        private Task _logic = Task.CompletedTask;
        private volatile bool _isFrozen;

        public Turbine(double power)
        {
            _power = power;
            _device = new ModbusDevice(
                Options.Create(new ModbusOptions { Port = Port, UnitId = 1 }), NullLogger<ModbusDevice>.Instance);
        }

        public int Port { get; } = FreePort();

        public bool IsFrozen { get => _isFrozen; set => _isFrozen = value; }

        public void GoOffline() => _device.GoOffline();

        public void GoOnline() => _device.GoOnline();

        public async Task StartAsync()
        {
            await _device.StartAsync(CancellationToken.None);
            _logic = RunAsync();
        }

        private async Task RunAsync()
        {
            for (ushort heartbeat = 0; !_stopping.IsCancellationRequested; await Task.Delay(20))
            {
                if (!IsFrozen)
                {
                    _device.Publish(new TurbineState(WindSpeedMs: 12, ActivePowerKw: _power, Heartbeat: heartbeat++));
                }
            }
        }

        public async ValueTask DisposeAsync()
        {
            await _stopping.CancelAsync();
            await _logic;
            await _device.StopAsync(CancellationToken.None);
            _device.Dispose();
            _stopping.Dispose();
        }
    }
}
