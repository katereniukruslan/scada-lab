# 0004. Stack: C# / ASP.NET Core 10 + Angular

- Status: Accepted
- Date: 2026-12-12

## Context

Goal: an industrial HMI/SCADA project for the EU market. The frontend is Angular, where experience already exists; the backend language is learned as part of the project.

## Options considered

1. Node.js backend — fastest to start, but rare in industrial automation.
2. Java — common with Angular in enterprise, less common in SCADA/HMI tooling.
3. C# / .NET — widely used in industrial software (OPC Foundation reference stack, many HMI/SCADA products, Windows-based engineering tools); syntax close to TypeScript.

## Decision

C# on .NET 10 (LTS until November 2028), ASP.NET Core, SignalR; Angular 22 on the frontend.

## Consequences

- Learning curve on C#; explanations use TypeScript/Angular analogies.
- Upgrade to the next LTS (.NET 12, expected November 2027) when stage work allows.

## Deviations

- 2026-12-22 — **.NET 11 (STS), C# 15** instead of .NET 10 (developer's decision). The OPC UA library chosen in ADR-0034 (UA-.NETStandard 2.0.4) depends on `Microsoft.Extensions.*` 11.0.1, which a .NET 10 host cannot compile against (CS1705 in the SCADA host, whose module hides the library with `PrivateAssets`). Support is no shorter: STS releases get 24 months since .NET 9, .NET 11 shipped 2026-11-10 and is supported until 2028-11-14, the same month as .NET 10 ([.NET Support Policy](https://dotnet.microsoft.com/Support/Policy)). Rejected: explicit `Microsoft.Extensions.*` 11 packages on .NET 10 (a mixed runtime), the older 1.5 line of the library (licence not checked). OpenAPI documents stay 3.1 (`OpenApiGenerateDocumentsOptions`), see ADR-0019.
