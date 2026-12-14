using ScadaLab.Acquisition;

// Design: composition root. The host knows the modules, not their insides: Acquisition is wired by one call,
// its Modbus adapter and polling stay internal to the module (ADR-0013).
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAcquisition(builder.Configuration);

var app = builder.Build();

// REST and SignalR come in week 3.

app.Run();
