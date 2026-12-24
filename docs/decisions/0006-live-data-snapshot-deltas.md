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
- 2026-12-23 — **a hub message that fails the schema is reported, not only survived.** Before, the client silently asked for a snapshot after every such message. Now `TagStore` passes each reason once to Angular's `ErrorHandler`, the screens show the mismatch until the next connection, the values are not called live, and a snapshot is requested 5 s later instead of at once. It is not thrown inside the stream: that would end the subscription and leave the last values on screen as if they were live.
- 2026-12-23 — **measured, not changed: the client applies changes one by one.** Every hub message copies the whole tag map: 10,000 changes over 10,000 tags took 7.2 s of work in the real `TagStore`, in batches of 1,000 they took 14 ms (unit test runner). With 8 tags, or 100 for 100 turbines, the difference is not noticeable, so batching (`bufferTime` in `live-telemetry-stream.ts`) was tried and removed; it comes back with many signals per turbine (`docs/open-questions.md`).
- 2026-12-23 — **a hub message carries many changes** (`TagsChanged`, ADR-0038 step 2), so the client copies its tag map once per message instead of once per change. A message is applied when `previous` ≤ the client's sequence < `sequence`; a gap is `previous` greater than it. This replaces the batching on the client from the entry above.
- 2026-12-15 (moved here from the open questions on 2026-12-24) — **one hub per server module**, several messages inside one hub: Acquisition has `/hubs/telemetry`, alarms will have their own. Why: a contract and its version per module (ADR-0018), access per hub (ADR-0010), a channel opens only where a screen needs it. Cost: no common order across hubs, so events (SOE, stage 4) are ordered by their source timestamps, and a partial failure is shown per channel.
