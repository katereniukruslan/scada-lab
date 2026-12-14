# 0006. Live data: snapshot + version + deltas

- Status: Accepted (full versioning from stage 1; stage 0 uses the simple form)
- Date: 2026-12-12

## Context

A client that connects (or reconnects) must not miss changes between loading the current state and subscribing to updates. Telecontrol protocols solve the same problem with a general interrogation followed by spontaneous transmission (IEC 104).

## Decision

1. Client connects to SignalR and buffers incoming deltas.
2. Client requests `GET /api/tags/snapshot` → values + `version`.
3. Client applies buffered and new deltas with `version > snapshot.version`, drops older ones.
4. On reconnect — repeat.

Stage 0: `GET /api/tags` + broadcast of each new value; the contract already reserves a `version` field.

## Consequences

- Server keeps a monotonic version counter per update batch.
- Enables conflation (coalescing many updates per frame) and replay mode later.
- Station layout (static) is a separate cached endpoint with ETag.

## Deviations

- 2026-12-14 — routes are prefixed with `/api/v1` (ADR-0018): `GET /api/v1/tags` in stage 0, `GET /api/v1/tags/snapshot` later. The protocol is unchanged.
