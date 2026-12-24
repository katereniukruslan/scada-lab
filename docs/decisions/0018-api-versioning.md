# 0018. API versioning: fixed /api/v1, semver per module document, changelog

- Status: Accepted
- Date: 2026-12-14

## Context

ADR-0015 makes the API code-first, with one OpenAPI document per backend module, generated at build time and committed. It does not say how a contract change is labelled or explained. A diff of `scada/openapi/` shows what changed in the schema, not what it means for a client, and not whether the change breaks one.

A private design-first reference project (ideas only) labels its contract with a semantic version in `info.version`, raised by hand on every change, and keeps a changelog that explains each version in terms of behaviour ("absent when…", "null when…"). Its generated client carries the version as a constant, but does not export it, so nobody can use it.

Constraints: a monorepo with one client, released together with the server (ADR-0012, ADR-0015); one developer; several module documents later (`telemetry`, `operations`, `history`, `lab`).

## Options considered

1. **No versions.** The git history is the version. Simple, but a schema diff alone does not say what a change means or whether it breaks the client.
2. **Versions in the URL that change** (`/api/v1` → `/api/v2`), several versions served at once. Needed when clients cannot be updated with the server (mobile apps, third parties). Here the only client ships in the same release, so a second URL version would be served to nobody.
3. **A fixed URL prefix and a semantic version per module document, with a changelog.** The prefix leaves room for a second contract without moving routes; the version and the changelog say what changed and how much.

## Decision

Option 3.

1. **Every REST route starts with `/api/v1`** (`GET /api/v1/tags`). The prefix does not change. Infrastructure endpoints that are not part of a module's contract (`/health`, used by Docker and monitoring) stay outside it.
2. **Each module document has its own semantic version** in `info.version`, starting at `1.0.0`. The source is a constant in the module (for Acquisition, e.g. `TelemetryApi.Version`); the host writes it into the document. Like the rest of the contract, it lives in C#.
3. **Semver rules for a contract:**
   - major — a change that breaks a client: a field or endpoint removed or renamed, a type changed, a field made nullable, a request parameter made required, **a new enum value** (a client that does not know it cannot handle it);
   - minor — a new endpoint, field or optional parameter;
   - patch — only `description` or `example`.
   A major change does not change the URL (point 1): server and client change in one commit.
4. **One changelog per module document**, `docs/api/<document>-changelog.md` (Keep a Changelog style, newest first). An entry says what changed for a client in terms of meaning, not only the schema. The changelog lives outside `scada/openapi/`, which is generated and never edited by hand.
5. **The frontend knows each module's version but never sets it.** The version comes from the module's document through generated code (`api:generate`, stage 1). Each frontend domain gets its own constant named after its document: `TELEMETRY_API_VERSION` in `core/telemetry`, later `OPERATIONS_API_VERSION` in `core/operations`. The domain exposes it through its `index.ts` (re-exported from `*.api.ts`; `generated/` stays internal, ADR-0015 item 5). Until stage 1 the REST call is hand-written and the frontend does not use the version.
6. **There is no single "API version", so nothing may look like one.** Every version is named together with its document, everywhere: `TelemetryApi.Version` in C#, `TELEMETRY_API_VERSION` in TypeScript, "telemetry 1.1.0" in a changelog, a commit or a conversation. No shared constant `ApiVersion` / `API_VERSION`. `v1` in the URL is the route prefix, not a version of any document.
7. **A check, not discipline** (stage 1, with the CI drift check of ADR-0015): a change of a document in `scada/openapi/` without a change of its version and a changelog entry fails the build. Later, a contract diff tool (e.g. `oasdiff`, license to check) says whether a change needed a major version.

## Consequences

- Every contract change carries a label and an explanation; the changelog is readable without opening the JSON.
- Raising the version is a manual step until the stage 1 check exists; until then it is part of the step review.
- A browser tab opened before a release talks to the new server until it is reloaded. Accepted: a breaking change is rare, and SignalR reconnects after a server restart anyway. Revisit if it causes real errors.
- SignalR is outside OpenAPI (ADR-0015); whether hub routes and messages carry a version is decided at the hub step.
- Revisit together with ADR-0015 when the API gets external consumers: then point 1 may need a second URL version served at the same time.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.

- 2026-12-14 — **SignalR hub, decided at the hub step.** The hub is a contract of its own, not part of the OpenAPI document: `telemetry hub`, version `TelemetryHub.Version` (from 1.0.0), changelog `docs/api/telemetry-hub-changelog.md`, which also describes the messages, since no document is generated for them. Route `/hubs/telemetry`, without `v1`. Same semver rules; a change of a shape both use (`TagValueResponse`) raises both versions. A standard description of message APIs (AsyncAPI) — when MQTT arrives.
- 2026-12-23 — **no document and no server test for the hub message** (developer's decision). A separate document would describe the tag shape twice; a test of the server alone does not show that the frontend expects the same message. What guards it: the tag shape is compared at build time, because REST and the hub share `toTagValue`; the envelope (`previous`, `sequence`, `changes`) is checked by Zod at run time, and a mismatch is reported (ADR-0006). A renamed message (`TagsChanged`) is noticed by nobody. Revisit when the hub gets messages REST does not have (alarms).
