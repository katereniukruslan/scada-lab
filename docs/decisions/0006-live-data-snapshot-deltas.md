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
- 2026-12-14 — **report by exception.** A tag value is published, and the version raised, only when its value, quality or reason changes; a new read with the same value and quality changes nothing. The timestamps of a published value are those of the read in which it first appeared, so they say when the value became what it is; freshness is shown by quality (`Good` means the link is alive, ADR-0002 `CommLossAfter`). The quality rules are not affected: the poller keeps its own latest copy. Source: the practice of reporting changes rather than every scan — spontaneous transmission in IEC 60870-5-104, data change notifications in OPC UA (default trigger "status + value", to verify in Part 4, DataChangeFilter), report by exception in Sparkplug B. Deadband per tag — stage 1. How freshness and these timestamps look on screen is decided at the screen step (`docs/open-questions.md`).
- 2026-12-14 — the snapshot and the change stream are one public port of Acquisition, `ITagValues` (`Snapshot()`, `Changes()`); the REST endpoint and the SignalR hub are adapters on it (ADR-0013).
- 2026-12-14 — the field called `version` above is named **`sequence`** in the contracts (`GET /api/v1/tags`, hub message `TagChanged`): it numbers data changes, and "version" is kept for contract versions (ADR-0018). Every change raises it by one, under the same lock as the value, so a snapshot's sequence matches exactly the values in it.
