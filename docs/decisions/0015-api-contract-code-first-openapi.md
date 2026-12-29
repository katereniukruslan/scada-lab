# 0015. API contract: code-first OpenAPI per module, generated Angular client

- Status: Accepted; the generator and the place of the client: ADR-0019
- Date: 2026-12-12, last changed 2026-12-29

## Context

Types written by hand on both sides drift apart silently: a renamed field becomes `undefined` on the screen, far from its cause. Backend, contract and client live in one repository and can change in one commit.

## Decision

- **C# is the source of truth.** ASP.NET Core writes the OpenAPI document at build time, one per module, committed in `scada/openapi/` (JSON: the build tool has no YAML option). The Lab service has its own in `lab/openapi/`.
- **The Angular client is generated** from it on purpose, by `pnpm api:generate`, committed and never edited by hand. Only `domain/<name>/api/` imports it and maps DTOs to models.
- **REST is not validated at run time:** the contract comes from the server's own code.
- **Hub messages are:** OpenAPI does not cover SignalR, so they arrive as `unknown` and a Zod schema checks every field. The import is `zod/mini`: 19 kB instead of 454 kB of minified code.
- **The other place for Zod is a form:** its rules are a schema `<name>-form.schema.ts` beside it (`docs/frontend-architecture.md`, "Forms"). Everywhere else ESLint refuses it.
- A new endpoint is described in the step plan before the code: path, response, errors (ProblemDetails).

## Rejected

| Option | Why |
| --- | --- |
| Design-first YAML | Two sources written by hand, weak server generators for .NET; pays off with several teams or a public API |
| Zod for REST | A second generated layer for a contract we generate ourselves |
| A published npm package | Turns one commit into release, version bump and upgrade |

## Consequences

- A contract change is a visible diff, and TypeScript shows every place that must follow.
- CI runs the build and the generator and fails on a difference (`.github/workflows/ci.yml`).
- Revisit design-first and the package when the API gets consumers outside this repository.
