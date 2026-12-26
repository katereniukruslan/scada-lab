# 0002. Tag value and quality model

- Status: Accepted
- Date: 2026-12-13, last changed 2026-12-26

An operator must never mistake missing data for a real value: 0 kW on a lost link is a classic HMI failure. So every value carries quality and time, as in IEC 104 quality descriptors and OPC UA StatusCode.

`TagValue`: `Name`, `Value`, `Unit`, `Quality` (`Good`, `Uncertain`, `Bad`), `Reason`, `Source`, `SourceTimestamp`, `ReceivedTimestamp`. The rules are a pure function of (previous state, poll result, time), so they are tested without timers. This file is longer than other decisions because its examples are the specification of the unit tests.

## Rules

| # | Rule | Why |
| --- | --- | --- |
| D1 | `Bad` when `CommLossAfter` (3 s) has passed since the last good read; until then nothing changes | One lost reply is not a lost link |
| D2 | A Modbus exception response → `Bad` at once, `ConfigError` | The device answers; a retry cannot help |
| D3 | `SourceTimestamp`: for Modbus the time of the response; for OPC UA the time from the DataValue [UA Part 4 7.11] | Modbus carries no time |
| D4 | NaN or infinity → `Bad`, no value, `InvalidValue` | It cannot be shown and must not become 0 |
| D5 | A reason next to quality: `None`, `NoDataYet`, `CommFailure`, `ConfigError`, `InvalidValue`, `DeviceStale`, `InternalError`, `DeviceUnreachable`, `SourceError` | "No link" and "wrong address" need different actions |
| D6 | The same heartbeat 3 polls in a row → `Uncertain`, `DeviceStale`. Compare "equal or not": 65535 → 0 is a change. Behind a gateway every device has its own heartbeat (ADR-0034) | One repeat is phase jitter between two timers |
| D7 | An unexpected exception → `Bad` at once, `InternalError`, for the affected tag only (all tags if the heartbeat read failed); polling goes on | It is our bug; `CommFailure` would send the operator to a healthy cable |
| D8 | The source answers but has no value: it lost the device → `DeviceUnreachable`, with the wait of D1; any other or unknown problem → `SourceError` at once; a request it refuses → `ConfigError` | Show only what is known, and on which side the fault is |
| D9 | `Source` is the unique name of the data source. When every tag of a source with several devices is `Bad (CommFailure)`, the HMI shows one line for the source | Eight tiles with one reason hide one fault |
| D10 | A configured heartbeat that the device refuses → `Uncertain`, `ConfigError`, and a warning in the log | The value is real, but a frozen device would go unnoticed; `DeviceStale` would claim what nobody measured |

Priority: `Bad` > `Uncertain` > `Good`; an invalid value wins over everything.

## Examples

Poll 1 s, `CommLossAfter` 3 s, heartbeat threshold 3.

| # | Situation | Result |
| --- | --- | --- |
| A1 | No poll yet | `Bad`, no value, `NoDataYet` |
| A2 | First good poll | `Good` |
| A3, A4 | Failures for less than 3 s | `Good`, last value and its time |
| A5, A6 | Failures for 3 s (exactly) and longer | `Bad (CommFailure)`, last value kept |
| A7 | Success again | `Good`, new value |
| A8 | Timeout, refused, broken connection | As A3–A6 |
| A9 | Exception 02 | `Bad (ConfigError)` at once |
| A10 | Failure before any value | `Bad (CommFailure)` at once, no value |
| B1–B3 | Heartbeat repeated 0, 1, 2 times | `Good` |
| B4, B7 | Repeated 3 times (also at 65535) | `Uncertain (DeviceStale)`, the value as read |
| B5, B6, B8 | It moves again; 65535 → 0; restart from 0 | `Good` |
| B9 | The heartbeat read is rejected, the tags are read | `Uncertain (ConfigError)`, the value as read; `Good` once it can be read |
| C1 | No link and a stale heartbeat | `Bad (CommFailure)` |
| C2, C3 | NaN, +∞ | `Bad (InvalidValue)`, no value |
| C4, C5 | −0.0; a number after NaN | `Good` (−0.0 becomes 0) |
| F1–F3 | Reading one tag throws, then works | That tag `Bad (InternalError)`, then `Good`; the others unaffected |
| F4, F5 | The heartbeat read throws | Every tag of that device `Bad`; other devices still polled |
| F6 | The server is stopping | Nothing changes |
| G1, G2 | The gateway lost the turbine: under 3 s, from 3 s | `Good`; then `Bad (DeviceUnreachable)`, last value |
| G3 | The same before any value | `Bad (DeviceUnreachable)` at once, no value |
| G4 | The source reports another or unknown code | `Bad (SourceError)` at once |
| G5 | The gateway comes back, the turbine does not | `CommFailure`, then `DeviceUnreachable` |
| H1, H5 | All tags of a source with several devices `CommFailure` | One line, for that source only |
| H2–H4, H7 | One tag has any other state | No line for the source; its devices as in H6 |
| H6 | A source with one device, or some devices of a source | The line names the devices, at most four: a tile can be out of view and says nothing to a screen reader (ADR-0016, rule 4) |
| H8 | Two sources with one name | The SCADA does not start |

## Invariants

| # | Always true |
| --- | --- |
| I1 | No value ⇒ `Bad` |
| I2 | `Good` ⇒ a finite value |
| I3 | A value is never NaN or infinity |
| I4 | No value ⇔ no timestamps |
| I5 | Going `Bad` because of the link changes neither value nor timestamps |
| I6 | Timestamps are UTC |
| I7 | `Good` ⇔ reason `None` |

Not an invariant: `SourceTimestamp` ≤ `ReceivedTimestamp`. Device clocks drift.
