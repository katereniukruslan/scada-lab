using Microsoft.Extensions.Options;
using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.Modbus;
using ScadaLab.Simulator.Turbine;
using ScadaLab.Simulator.Weather;

// Design: composition root. The only place that knows every concrete class and wires them together;
// the classes themselves receive their dependencies and never create them (dependency injection).
var builder = Host.CreateApplicationBuilder(args);

// Settings from appsettings.json, checked at start: a wrong value stops the process instead of running a broken model.
builder.Services.AddOptions<WindOptions>()
    .Bind(builder.Configuration.GetSection(WindOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Wind has an invalid value.")
    .ValidateOnStart();
builder.Services.AddOptions<TurbineOptions>()
    .Bind(builder.Configuration.GetSection(TurbineOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Turbine has an invalid value.")
    .ValidateOnStart();
builder.Services.AddOptions<FaultOptions>()
    .Bind(builder.Configuration.GetSection(FaultOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Faults has an invalid value.")
    .ValidateOnStart();
builder.Services.AddOptions<ModbusOptions>()
    .Bind(builder.Configuration.GetSection(ModbusOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Modbus has an invalid value.")
    .ValidateOnStart();

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton(PowerCurve.Default);
builder.Services.AddSingleton(sp =>
{
    var wind = sp.GetRequiredService<IOptions<WindOptions>>().Value;
    var random = wind.Seed is int seed ? new Random(seed) : new Random();
    return new WindModel(wind, random);
});

// One ModbusDevice instance plays two roles: the sink the turbine writes to and a hosted service with a lifecycle.
builder.Services.AddSingleton<ModbusDevice>();
builder.Services.AddSingleton<ITurbineStateSink>(sp => sp.GetRequiredService<ModbusDevice>());

// Order matters: hosted services start in registration order. The turbine publishes its first state,
// then the device starts listening, so no client ever reads registers the model has not written yet.
builder.Services.AddHostedService<TurbineWorker>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<ModbusDevice>());

var host = builder.Build();
host.Run();
