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

TODO: decide whether to keep a reason code (e.g. `CommFailure`, `Stale`) next to quality — useful for the UI and maps to OPC UA substatus. Later: `Substituted` flag for manually overridden values (seen in Ignition as "Overridden Points").

## Consequences

- Rules implemented as a pure function over (previous state, read result, time) and unit-tested with `TimeProvider`/`FakeTimeProvider`.
- UI shows quality by shape and label, not by colour alone.
