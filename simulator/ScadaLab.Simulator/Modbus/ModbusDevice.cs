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
    private readonly ModbusTcpServer _server = new(); // asynchronous mode: requests are answered immediately
    private readonly ModbusOptions _options;
    private readonly ILogger<ModbusDevice> _logger;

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
            RegisterMap.Write(_server.GetHoldingRegisters(_options.UnitId), (float)state.ActivePowerKw, state.Heartbeat);
        }
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        _server.Start(new IPEndPoint(IPAddress.Any, _options.Port));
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
