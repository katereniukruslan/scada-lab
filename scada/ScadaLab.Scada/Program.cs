using System.Reflection;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.OpenApi;
using ScadaLab.Access;
using ScadaLab.Acquisition;
using ScadaLab.History;
using ScadaLab.Operations;
using ScadaLab.PlantStructure;

// Design: composition root. The host knows the modules, not their insides: Acquisition is wired by one call,
// its Modbus adapter and polling stay internal to the module (ADR-0013).
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAccess(builder.Configuration);
builder.Services.AddAcquisition(builder.Configuration);
builder.Services.AddPlantStructure(builder.Configuration);
builder.Services.AddOperations(builder.Configuration);
builder.Services.AddHistory(builder.Configuration);

// `dotnet build` starts this program to write the OpenAPI documents (ADR-0015); it must not write into the files.
if (Assembly.GetEntryAssembly()?.GetName().Name != "GetDocument.Insider")
{
    builder.Services.AddAccessStorage();
    builder.Services.AddHistoryCollecting();
    builder.Services.AddAlarmWatching();
}

// A convention for every module's API: enums travel as their names ("Good"), not numbers (ADR-0015).
// Readable in DevTools, and reordering an enum in C# does not change meaning.
// Numbers are numbers: the web defaults also accept numbers written as strings, which makes the contract say
// "number or string" and the generated TypeScript type `number | string`.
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
builder.Services.AddOpenApi(PlantStructureModule.DocumentName, options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = PlantStructureModule.Version;
    return Task.CompletedTask;
}));

builder.Services.AddOpenApi(HistoryApi.DocumentName, options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = HistoryApi.Version;
    return Task.CompletedTask;
}));

builder.Services.AddOpenApi(AlarmsApi.DocumentName, options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = AlarmsApi.Version;

    // ADR-0019: preserve the mutually exclusive states in the generated Angular client.
    if (document.Components?.Schemas?["AlarmResponse"] is OpenApiSchema alarm && alarm.AnyOf is { } variants)
    {
        alarm.OneOf = variants;
        alarm.AnyOf = null;
        foreach (var variant in variants.OfType<OpenApiSchemaReference>())
        {
            variant.Target!.Required!.Add("state");
        }
    }

    return Task.CompletedTask;
}));

builder.Services.AddOpenApi(AccessApi.DocumentName, options => options.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = AccessApi.Version;

    // In C# a permission is a string, the name of a policy. The contract lists the names, so the HMI cannot ask for one that does not exist.
    document.AddComponent("Permission", new OpenApiSchema { Type = JsonSchemaType.String, Enum = [.. AccessApi.PermissionNames] });
    var session = (OpenApiSchema)document.Components!.Schemas!["SessionResponse"];
    ((OpenApiSchema)session.Properties!["permissions"]).Items = new OpenApiSchemaReference("Permission", document);
    return Task.CompletedTask;
}));

// SignalR for the live data hubs, with the same JSON convention as the REST APIs: enums travel as their names.
builder.Services.AddSignalR()
    .AddJsonProtocol(options => options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// How fast a dead browser link is noticed (ADR-0025): the server pings every KeepAliveInterval and drops a client
// silent for ClientTimeoutInterval. The browser's side is in signalr-channels.ts. Each side's timeout must be at least
// twice the other side's ping, so one lost ping is not a lost link (Microsoft Learn, "ASP.NET Core SignalR configuration").
builder.Services.AddOptions<HubOptions>()
    .Bind(builder.Configuration.GetSection("SignalR"))
    .Validate(
        options => options.ClientTimeoutInterval >= 2 * options.KeepAliveInterval,
        "SignalR:ClientTimeoutInterval must be at least twice SignalR:KeepAliveInterval (ADR-0025).")
    .ValidateOnStart();

// Health of the process only: 200 while the server answers. What "healthy" means for a SCADA (device links,
// Degraded vs Unhealthy, who reads it) is an open question for stage 1 (docs/open-questions.md).
// Outside /api/v1 and outside the OpenAPI documents: it is for Docker and monitoring, not a module contract (ADR-0018).
builder.Services.AddHealthChecks();

var app = builder.Build();

// Users are managed in the terminal of the server (ADR-0044): `users add …` does its work and never starts the server.
if (AccessTerminal.IsCommand(args)) return AccessTerminal.Run(args, app.Services);

app.MapHealthChecks("/health").AllowAnonymous(); // For Docker; it says nothing about the plant (ADR-0044).
app.MapAccess();
app.MapTelemetry();
app.MapPlantStructure();
app.MapHistory();
app.MapAlarms();

// The host is the only one that knows both modules, so it compares their lists (ADR-0039).
var gaps = StructureGaps.Between(
    app.Services.GetRequiredService<PlantStructureResponse>(), app.Services.GetRequiredService<AcquiredDevices>().Names);
if (gaps.WithoutTags.Count > 0)
{
    app.Logger.LogWarning("Plant structure: no tags for {Turbines}", string.Join(", ", gaps.WithoutTags));
}

if (gaps.NotInStructure.Count > 0)
{
    app.Logger.LogWarning("Plant structure: tags of unknown devices {Devices}", string.Join(", ", gaps.NotInStructure));
}

app.Run();
return 0;
