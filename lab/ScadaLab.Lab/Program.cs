using ScadaLab.Lab;

var builder = WebApplication.CreateBuilder(args);
var options = builder.Configuration.GetSection(LabOptions.SectionName).Get<LabOptions>() ?? new();

// Loopback only, in code and not in configuration: the service breaks things and has no authentication (ADR-0035).
builder.WebHost.ConfigureKestrel(kestrel => kestrel.ListenLocalhost(options.Port));
builder.Services.AddSingleton(options);
builder.Services.AddSingleton<TurbineServicePort>();
builder.Services.AddProblemDetails();

var app = builder.Build();
app.MapLab();
app.Lifetime.ApplicationStarted.Register(() => app.Logger.LogInformation(
    "Lab service on http://localhost:{Port}, turbines from {SocketDirectory}", options.Port, options.SocketDirectory));
app.Run();
