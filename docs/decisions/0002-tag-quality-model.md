# 0002. Tag value and quality model

- Status: Proposed (to be finished in stage 0, week 2)
- Date: 2026-12-12

## Context

An operator must never mistake missing data for a real value. Showing 0 kW when the link is down is a classic HMI failure. Every value therefore carries quality and timestamps, as in IEC 104 quality descriptors and OPC UA StatusCode.

## Decision (draft)

`TagValue`: `Name`, `Value`, `Unit`, `Quality` (`Good` | `Uncertain` | `Bad`), `SourceTimestamp` (when measured), `ReceivedTimestamp` (when the SCADA server got it).

Rules for stage 0:

| Condition | Quality | Shown value |
| --- | --- | --- |
| Successful read | Good | New value |
| Read failed / timeout, no success for ≤ 5 s | Bad | Last value, marked "unreliable" |
| Heartbeat register unchanged for 3 polls | Uncertain | Last value, marked "stale" |
| First successful read after failure | Good | New value |

**Heartbeat wraparound.** The heartbeat is a uint16 register: after 65535 comes 0 (`docs/modbus-map.md`). A step 65535 → 0 is a change like any other, so it must not count towards "unchanged" and must not be treated as a restart or an error. Compare "equal or not equal", never "greater than". A dedicated unit test covers the 65535 → 0 step.

**Invariants of `TagValue`.** The model has explicit invariants, each checked by a unit test, e.g. "quality `Bad` never comes with a value the device did not send (no substituted zero)". The full list is proposed as a table at the start of week 2, together with the examples table for the quality rules (`docs/plan/process.md`, step 2).

TODO: decide whether to keep a reason code (e.g. `CommFailure`, `Stale`) next to quality — useful for the UI and maps to OPC UA substatus. Later: `Substituted` flag for manually overridden values (seen in Ignition as "Overridden Points").

## Consequences

- Rules implemented as a pure function over (previous state, read result, time) and unit-tested with `TimeProvider`/`FakeTimeProvider`.
- UI shows quality by shape and label, not by colour alone.
