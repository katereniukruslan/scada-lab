using System.Net;
using FluentModbus;
using Microsoft.Extensions.Options;
using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Modbus;

/// <summary>
/// The turbine controller's Modbus TCP interface: a server that serves the register map to any client.
/// The only place in the simulator that knows the Modbus library (ADR-0003).
/// </summary>
/// <remarks>
/// Design: information hiding. The library, the unit registration and the locking are private details of this class;
/// the rest of the simulator sees only <see cref="ITurbineStateSink"/>, so replacing the library touches one file.
/// </remarks>
internal sealed class ModbusDevice : IHostedService, ITurbineStateSink, IDisposable
{
    // Asynchronous mode: requests are answered immediately. The timeout is off, because it can lock the server up:
    // ClientListener closes the connections instead.
    private readonly ModbusTcpServer _server = new() { ConnectionTimeout = TimeSpan.MaxValue };
    private readonly ModbusOptions _options;
    private readonly ILogger<ModbusDevice> _logger;
    private readonly Lock _linkLock = new();
    private bool _offline;

    public ModbusDevice(IOptions<ModbusOptions> options, ILogger<ModbusDevice> logger)
    {
        _options = options.Value;
        _logger = logger;

        // Register the unit from docs/modbus-map.md; without it the server answers only unit 0.
        _server.AddUnit(_options.UnitId);
        _server.RequestValidator = (_, function, address, quantity) => RegisterMap.Validate(function, address, quantity);
    }

    public void Publish(TurbineState state)
    {
        // In asynchronous mode clients read the buffer from other threads; the lock keeps the two registers
        // of a float32 consistent (FluentModbus documentation, "Modbus TCP server").
        lock (_server.Lock)
        {
            RegisterMap.Write(
                _server.GetHoldingRegisters(_options.UnitId), (float)state.ActivePowerKw, (float)state.WindSpeedMs, state.Heartbeat);
        }
    }

    /// <summary>Whether the Modbus interface is switched off (the <c>offline</c> fault, ADR-0035).</summary>
    public bool IsOffline
    {
        get { lock (_linkLock) { return _offline; } }
    }

    /// <summary>
    /// Switches the Modbus interface off: the port closes and every open connection is dropped, while the turbine
    /// itself runs on. Returns false when it was off already.
    /// </summary>
    /// <remarks>
    /// A simplification: this host still refuses a connection at once, while a controller without power does not answer
    /// at all. The silent kind is a fault of the field (ADR-0031).
    /// </remarks>
    public bool GoOffline()
    {
        lock (_linkLock)
        {
            if (_offline)
            {
                return false;
            }

            _server.Stop();
            _offline = true;
            return true;
        }
    }

    /// <summary>Opens the Modbus interface again. Returns false when it was open already.</summary>
    public bool GoOnline()
    {
        lock (_linkLock)
        {
            if (!_offline)
            {
                return false;
            }

            Listen(); // throws when another process took the port meanwhile: the device stays offline
            _offline = false;
            return true;
        }
    }

    private void Listen() => _server.Start(new ClientListener(new IPEndPoint(IPAddress.Any, _options.Port)));

    public Task StartAsync(CancellationToken cancellationToken)
    {
        Listen();
        _logger.LogInformation("Modbus TCP server listening on port {Port}, unit {UnitId}", _options.Port, _options.UnitId);
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        _server.Stop();
        return Task.CompletedTask;
    }

    public void Dispose() => _server.Dispose();
}
