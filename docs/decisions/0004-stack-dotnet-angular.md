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
