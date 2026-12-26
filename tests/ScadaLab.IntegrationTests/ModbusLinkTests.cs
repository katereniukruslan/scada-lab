using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;
using ScadaLab.Simulator.Modbus;
using ScadaLab.Simulator.Turbine;

namespace ScadaLab.IntegrationTests;

/// <summary>
/// The SCADA's Modbus adapter against the simulator's Modbus server: real frames over TCP on loopback.
/// Checks what unit tests cannot: the library's behaviour on the wire, timeouts and reconnects (scenarios S-01, S-02, S-04, S-06).
/// </summary>
public sealed class ModbusLinkTests : IAsyncLifetime
{
    /// <summary>For the tests that wait for the timeout itself.</summary>
    private static readonly TimeSpan ShortTimeout = TimeSpan.FromMilliseconds(500);

    /// <summary>For a device that answers: long enough for a busy CI machine, where 500 ms was not (2026-12-26).</summary>
    private static readonly TimeSpan AmpleTimeout = TimeSpan.FromSeconds(5);

    private readonly int _port = FreePort();
    private ModbusDevice? _device;

    public Task InitializeAsync() => StartDeviceAsync();

    public async Task DisposeAsync() => await StopDeviceAsync();

    [Fact]
    public async Task S01_the_SCADA_reads_the_power_the_simulator_wrote()
    {
        _device!.Publish(new TurbineState(WindSpeedMs: 12, ActivePowerKw: 3600, Heartbeat: 7));
        using var connection = Connection();

        var power = await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None);
        var heartbeat = await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None);

        Assert.Equal(new ushort[] { 0x4561, 0x0000 }, Assert.IsType<RegisterRead.Registers>(power).Values);
        Assert.Equal(new ReadOutcome.Read(3600), PointDecoder.ToOutcome(power, Binding()));
        Assert.Equal(new ushort[] { 7 }, Assert.IsType<RegisterRead.Registers>(heartbeat).Values);
    }

    [Fact]
    public async Task S04_an_address_outside_the_map_is_exception_02_not_zeros()
    {
        using var connection = Connection();

        var read = await connection.ReadHoldingRegistersAsync(100, 2, CancellationToken.None);

        Assert.Equal(2, Assert.IsType<RegisterRead.Exception>(read).Code);
    }

    [Fact]
    public async Task S06_a_wrong_unit_id_gets_no_answer_within_the_timeout()
    {
        using var connection = Connection(unitId: 0, timeout: ShortTimeout);
        var watch = Stopwatch.StartNew();

        var read = await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None);

        Assert.IsType<RegisterRead.NoAnswer>(read);
        Assert.InRange(watch.Elapsed, ShortTimeout * 0.8, ShortTimeout * 4);   // not forever: the timeout is set
    }

    [Fact]
    public async Task S02_no_answer_while_the_device_is_down_then_reconnects_by_itself()
    {
        _device!.Publish(new TurbineState(12, 3600, 1));
        using var connection = Connection();
        Assert.IsType<RegisterRead.Registers>(await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None));

        await StopDeviceAsync();
        Assert.IsType<RegisterRead.NoAnswer>(await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None));
        Assert.IsType<RegisterRead.NoAnswer>(await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None));

        await StartDeviceAsync();
        _device!.Publish(new TurbineState(12, 3600, 0));
        var read = await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None);

        Assert.Equal(new ushort[] { 0 }, Assert.IsType<RegisterRead.Registers>(read).Values);   // restart: heartbeat from 0
    }

    [Fact]
    public async Task Offline_the_turbine_is_lost_for_a_connected_client_and_comes_back_with_its_current_value()
    {
        // ADR-0035: the same device object closes and opens its port, the registers go on meanwhile.
        _device!.Publish(new TurbineState(12, 3600, 1));
        using var connection = Connection();
        Assert.IsType<RegisterRead.Registers>(await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None));

        await ServerKnowsTheClientAsync();
        Assert.True(_device.GoOffline());
        Assert.False(_device.GoOffline());   // idempotent
        Assert.IsType<RegisterRead.NoAnswer>(await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None));
        _device.Publish(new TurbineState(12, 3600, 5));

        Assert.True(_device.GoOnline());
        Assert.False(_device.GoOnline());
        var read = await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None);
        Assert.Equal(new ushort[] { 5 }, Assert.IsType<RegisterRead.Registers>(read).Values);

        // A short break nobody polled in: the client learns of it from one failed read, then reconnects.
        await ServerKnowsTheClientAsync();
        Assert.True(_device.GoOffline());
        Assert.True(_device.GoOnline());
        Assert.IsType<RegisterRead.NoAnswer>(await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None));
        Assert.IsType<RegisterRead.Registers>(await connection.ReadHoldingRegistersAsync(9, 1, CancellationToken.None));
    }

    // FluentModbus 5.3.2 answers a new client before it adds it to the list that Stop closes (ModbusTcpServer.cs:136-149
    // at v5.3.2): a server stopped in between leaves that connection open. A real break does not come within microseconds
    // of a connect, so the test waits instead.
    private static Task ServerKnowsTheClientAsync() => Task.Delay(100);

    [Fact]
    public async Task A_device_that_drops_connection_attempts_is_no_answer_within_the_timeout()
    {
        // A listener that never accepts: once its accept queue is full, the kernel drops further SYNs, so a connect
        // neither succeeds nor is refused — what a pulled cable or an overloaded device looks like (seen 2026-12-22).
        using var silent = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
        silent.Bind(new IPEndPoint(IPAddress.Loopback, 0));
        silent.Listen(0);
        var silentPort = ((IPEndPoint)silent.LocalEndPoint!).Port;
        var fillers = Enumerable.Range(0, 4).Select(_ => new TcpClient()).ToList();
        try
        {
            foreach (var filler in fillers)
            {
                _ = filler.ConnectAsync(IPAddress.Loopback, silentPort);
            }

            await Task.Delay(200);
            using var connection = Connection(port: silentPort, timeout: ShortTimeout);
            var watch = Stopwatch.StartNew();

            var read = await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None);

            Assert.IsType<RegisterRead.NoAnswer>(read);
            Assert.InRange(watch.Elapsed, ShortTimeout * 0.8, ShortTimeout * 4);
        }
        finally
        {
            fillers.ForEach(filler => filler.Dispose());
        }
    }

    [Fact]
    public async Task One_wrong_address_next_to_a_good_one_does_not_spoil_it()
    {
        // 0–1, 2–3 and 4–5 are neighbours, so they are one request; the simulator has nothing at 4 and rejects all of it.
        _device!.Publish(new TurbineState(12, 3600, 1));
        using var reader = new ModbusDeviceReader(new ModbusDeviceOptions
        {
            Name = "WTG01",
            Host = "localhost",
            Port = _port,
            RequestTimeout = AmpleTimeout,
            Tags =
            [
                Binding(),
                new() { Name = "WTG01.WindSpeed", Unit = "m/s", Address = 2 },
                new() { Name = "WTG01.Wrong", Unit = "kW", Address = 4 },
            ],
        });

        var outcomes = (await reader.ReadTagsAsync(CancellationToken.None)).Outcomes;

        Assert.Equal(new ReadOutcome.Read(3600), outcomes["WTG01.ActivePower"]);
        Assert.Equal(new ReadOutcome.Read(12), outcomes["WTG01.WindSpeed"]);
        Assert.IsType<ReadOutcome.Rejected>(outcomes["WTG01.Wrong"]);
    }

    [Fact]
    public async Task B9_a_wrong_heartbeat_address_is_rejected_while_the_tags_can_be_read()
    {
        _device!.Publish(new TurbineState(12, 3600, 1));
        using var reader = new ModbusDeviceReader(new ModbusDeviceOptions
        {
            Name = "WTG01",
            Host = "localhost",
            Port = _port,
            RequestTimeout = AmpleTimeout,
            HeartbeatAddress = 100,
            Tags = [Binding()],
        });

        Assert.IsType<HeartbeatReading.Rejected>(await reader.ReadHeartbeatAsync(CancellationToken.None));
        Assert.Equal(new ReadOutcome.Read(3600), (await reader.ReadTagsAsync(CancellationToken.None)).Outcomes["WTG01.ActivePower"]);
    }

    private ModbusDeviceConnection Connection(byte unitId = 1, int? port = null, TimeSpan? timeout = null) => new(new ModbusDeviceOptions
    {
        Name = "WTG01",
        Host = "localhost",
        Port = port ?? _port,
        UnitId = unitId,
        RequestTimeout = timeout ?? AmpleTimeout,
        Tags = [Binding()],
    });

    private static ModbusPointBinding Binding() => new() { Name = "WTG01.ActivePower", Unit = "kW", Address = 0 };

    private async Task StartDeviceAsync()
    {
        _device = new ModbusDevice(Options.Create(new ScadaLab.Simulator.Modbus.ModbusOptions { Port = _port, UnitId = 1 }), NullLogger<ModbusDevice>.Instance);
        await _device.StartAsync(CancellationToken.None);
    }

    private async Task StopDeviceAsync()
    {
        if (_device is null)
        {
            return;
        }

        await _device.StopAsync(CancellationToken.None);
        _device.Dispose();
        _device = null;
    }

    private static int FreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }
}
