using Microsoft.OpenApi;
using System.Text.Json.Serialization;
using ScadaLab.Lab;

var builder = WebApplication.CreateBuilder(args);
var options = builder.Configuration.GetSection(LabOptions.SectionName).Get<LabOptions>() ?? new();

// Loopback only, in code and not in configuration: the service breaks things and has no authentication (ADR-0035).
builder.WebHost.ConfigureKestrel(kestrel => kestrel.ListenLocalhost(options.Port));
builder.Services.AddSingleton(options);
builder.Services.AddSingleton<TurbineServicePort>();
builder.Services.AddProblemDetails();

// A number is a number, not also a string: otherwise the contract gives every number the type "number or string".
builder.Services.ConfigureHttpJsonOptions(json => json.SerializerOptions.NumberHandling = JsonNumberHandling.Strict);

// Written to lab/openapi/ at build time (ADR-0015), see the .csproj. The running service does not serve it.
builder.Services.AddOpenApi(LabEndpoints.DocumentName, openApi => openApi.AddDocumentTransformer((document, _, _) =>
{
    document.Info.Version = LabEndpoints.Version;

    // The Angular generator flattens anyOf. Each state selects exactly one variant (ADR-0019).
    if (document.Components?.Schemas?[nameof(LabTurbine)] is OpenApiSchema turbine)
    {
        turbine.OneOf = turbine.AnyOf;
        turbine.AnyOf = null;
        foreach (var variant in turbine.OneOf!.OfType<OpenApiSchemaReference>())
        {
            variant.Target!.Required!.Add("state");
        }
    }

    return Task.CompletedTask;
}));

var app = builder.Build();
app.MapLab();
app.Lifetime.ApplicationStarted.Register(() => app.Logger.LogInformation(
    "Lab service on http://localhost:{Port}, turbines from {SocketDirectory}", options.Port, options.SocketDirectory));
app.Run();
