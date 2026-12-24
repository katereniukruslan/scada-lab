using Microsoft.Extensions.Options;
using ScadaLab.Simulator.Ctl;
using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.Modbus;
using ScadaLab.Simulator.ServicePort;
using ScadaLab.Simulator.Turbine;
using ScadaLab.Simulator.Weather;

// `ctl …` is the terminal client of a running simulator's service port, not a simulator (ADR-0032):
// it builds no host, reads only environment variables (to find the socket) and exits.
if (args is ["ctl", .. var ctlArgs])
{
    var environment = new ConfigurationBuilder().AddEnvironmentVariables().Build();
    return await CtlCommand.RunAsync(ctlArgs, environment, Console.Out, Console.Error);
}

// Design: composition root. The only place that knows every concrete class and wires them together;
// the classes themselves receive their dependencies and never create them (dependency injection).
// WebApplication is the same Generic Host plus the Kestrel web server, needed for the service port (ADR-0032).
var builder = WebApplication.CreateBuilder(args);

// Settings from appsettings.json, checked at start: a wrong value stops the process instead of running a broken model.
builder.Services.AddOptions<WindOptions>()
    .Bind(builder.Configuration.GetSection(WindOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Wind has an invalid value.")
    .ValidateOnStart();
builder.Services.AddOptions<TurbineOptions>()
    .Bind(builder.Configuration.GetSection(TurbineOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Turbine has an invalid value: TickPeriod above 0, "
        + "Id of 1-32 letters, digits or '-'.")
    .Validate(o => o.HasValidTypes(), "Simulator:Turbine:Types needs at least one type, each with rated power above 0, "
        + "0 <= cut-in < re cut-in < cut-out and a power table name of letters, digits, '.', '-' or '_'.")
    .Validate(o => o.HasSelectedType(), "Simulator:Turbine:Type does not name an entry of Simulator:Turbine:Types.")
    .ValidateOnStart();
builder.Services.AddOptions<FaultOptions>()
    .Bind(builder.Configuration.GetSection(FaultOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Faults has an invalid value.")
    .ValidateOnStart();
builder.Services.AddOptions<ModbusOptions>()
    .Bind(builder.Configuration.GetSection(ModbusOptions.SectionName))
    .Validate(o => o.IsValid(), "Simulator:Modbus has an invalid value.")
    .ValidateOnStart();

// The service port listens on a Unix domain socket, not on a TCP port: nothing on any network can reach it, and file
// permissions decide who may (ADR-0032). Kestrel is configured before the app is built, so the settings are read
// from configuration directly here.
var turbineId = (builder.Configuration.GetSection(TurbineOptions.SectionName).Get<TurbineOptions>() ?? new()).Id;
var servicePort = builder.Configuration.GetSection(ServicePortOptions.SectionName).Get<ServicePortOptions>() ?? new();
var socketPath = servicePort.SocketPathFor(turbineId);
if (!servicePort.IsValidFor(turbineId))
{
    throw new OptionsValidationException(ServicePortOptions.SectionName, typeof(ServicePortOptions),
        [$"Simulator:ServicePort:SocketPath '{socketPath}' must be an absolute path of at most 107 bytes."]);
}
ServiceSocket.Prepare(socketPath);
builder.WebHost.ConfigureKestrel(kestrel => kestrel.ListenUnixSocket(socketPath));

builder.Services.AddSingleton(TimeProvider.System);
// The power curve of the type this process plays (ADR-0030): the type from configuration, the table from its file.
// A missing or broken table file stops the process at start, like an invalid setting.
builder.Services.AddSingleton(sp =>
{
    var type = sp.GetRequiredService<IOptions<TurbineOptions>>().Value.SelectedType;
    var table = PowerTable.Parse(File.ReadAllText(PowerTable.PathOf(type.PowerTable)));
    return PowerCurve.For(type, table);
});
builder.Services.AddSingleton(sp =>
{
    var wind = sp.GetRequiredService<IOptions<WindOptions>>().Value;
    var random = wind.Seed is int seed ? new Random(seed) : new Random();
    return new WindModel(wind, random);
});

// Runtime faults: the tick loop reads them, the service port switches them (ADR-0032).
builder.Services.AddSingleton<FaultSwitches>();
builder.Services.AddSingleton<WindOverride>();

// One ModbusDevice instance plays two roles: the sink the turbine writes to and a hosted service with a lifecycle.
// Several sinks may be registered under one interface; the turbine publishes to all of them (like Angular's multi providers).
builder.Services.AddSingleton<ModbusDevice>();
builder.Services.AddSingleton<ITurbineStateSink>(sp => sp.GetRequiredService<ModbusDevice>());
builder.Services.AddSingleton<LatestState>();
builder.Services.AddSingleton<ITurbineStateSink>(sp => sp.GetRequiredService<LatestState>());
builder.Services.AddSingleton<TurbineView>();

// Order matters: hosted services start in registration order. The turbine publishes its first state,
// then the device starts listening, so no client ever reads registers the model has not written yet.
builder.Services.AddHostedService<TurbineWorker>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<ModbusDevice>());

var app = builder.Build();
app.MapServicePort();
// Announce the service port once everything has started, after the turbine and the Modbus server lines.
app.Lifetime.ApplicationStarted.Register(() =>
    app.Services.GetRequiredService<ILoggerFactory>().CreateLogger(ServicePortEndpoints.LogCategory).LogInformation(
        "Service port on {SocketPath} (owner only): GET /state, POST|DELETE /faults/freeze|offline, PUT|DELETE /faults/power, /wind", socketPath));
// The socket file outlives the process unless removed; a clean stop removes it (a killed process leaves it, see ServiceSocket).
app.Lifetime.ApplicationStopped.Register(() => File.Delete(socketPath));
app.Run();
return 0;
