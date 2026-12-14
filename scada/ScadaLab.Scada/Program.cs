using System.Text.Json.Serialization;
using ScadaLab.Acquisition;

// Design: composition root. The host knows the modules, not their insides: Acquisition is wired by one call,
// its Modbus adapter and polling stay internal to the module (ADR-0013).
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAcquisition(builder.Configuration);

// A convention for every module's API: enums travel as their names ("Good"), not numbers (decision D3 in
// docs/lab/api-contract-predictions.md). Readable in DevTools, and reordering an enum in C# does not change meaning.
// Numbers are numbers: the web defaults also accept numbers written as strings, which makes the contract say
// "number or string" and the generated TypeScript type `number | string` (prediction P2).
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});

// One OpenAPI document per module (ADR-0015), each with its own contract version (ADR-0018).
// The documents are written to scada/openapi/ at build time, see the .csproj.
builder.Services.AddOpenApi(TelemetryApi.DocumentName, options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = TelemetryApi.Version;
    return Task.CompletedTask;
}));

var app = builder.Build();

app.MapTelemetry();

// SignalR comes later in week 3.

app.Run();
