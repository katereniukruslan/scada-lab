# 0018. API versioning: fixed /api/v1, semver per module document, changelog

- Status: Accepted
- Date: 2026-12-14, last changed 2026-12-23

## Context

A diff of an OpenAPI document shows what changed in the schema, not what it means for a client or whether it breaks one. The only client is released together with the server.

## Decision

1. **Every REST route of a module starts with `/api/v1`,** and the prefix does not change. `/health` stays outside.
2. **Each module document has its own semantic version,** a constant in the module (`TelemetryApi.Version`).
   - major: a field or endpoint removed or renamed, a type changed, a field made nullable, a parameter made required, **a new enum value**;
   - minor: a new endpoint, field or optional parameter;
   - patch: only descriptions.
3. **One changelog per document,** `docs/api/<document>-changelog.md`: what changed for a client in meaning.
4. **There is no single "API version".** A version is always named with its document: "telemetry 1.1.0". No constant `ApiVersion`.
5. **The hub is a contract of its own:** `TelemetryHub.Version`, the route without `v1`, its changelog describes the messages. A change of the tag shape raises both versions. What guards it: REST and the hub share one mapping on the client, checked at build time, and Zod checks the envelope at run time. A renamed message is noticed by nobody; revisit when the hub gets messages REST does not have.

## Rejected

- **No versions:** a schema diff does not say what a change means.
- **`/api/v2` beside `/api/v1`:** needed when clients cannot be updated with the server. Here it would serve nobody.

## Consequences

- Raising a version is a manual step until CI checks that a changed document has a new version and an entry.
- A browser tab opened before a release talks to the new server until it is reloaded. Accepted.
- Revisit with ADR-0015 when the API gets external consumers.
