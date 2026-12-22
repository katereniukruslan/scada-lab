# 0002. Tag value and quality model

- Status: Accepted
- Date: 2026-12-12, accepted 2026-12-13

## Context

An operator must never mistake missing data for a real value. Showing 0 kW when the link is down is a classic HMI failure. Every value therefore carries quality and timestamps, as in IEC 104 quality descriptors and OPC UA StatusCode.

## Decision

`TagValue`: `Name`, `Value`, `Unit`, `Quality` (`Good` | `Uncertain` | `Bad`), `Reason`, `SourceTimestamp` (when measured), `ReceivedTimestamp` (when the SCADA server got it).

**Decisions behind the rules** (agreed on 2026-12-13 together with the examples below):

| # | Question | Decision | Why |
| --- | --- | --- | --- |
| D1 | Does one failed poll make a tag `Bad`? | No. `Bad` when `CommLossAfter` (configuration, 3 s) has passed since the last successful read; until then the last value keeps its quality | One lost reply is not a lost link, and quality must not flicker. 3 s plus a 1 s request timeout stays within the stage 0 criterion "Bad within 5 s" |
| D2 | Exception response (e.g. 02 Illegal Data Address) | `Bad` at once, reason `ConfigError` | The device answers, the link is fine, a retry cannot help; a wrong address must be visible at once (scenario S-04) |
| D3 | `SourceTimestamp` for Modbus | The time the response was received | Modbus carries no measurement time. A simplification; IEC 104 brings device time (stage 3) |
| D3a | `SourceTimestamp` for OPC UA (2026-12-22, ADR-0034) | The DataValue's SourceTimestamp; the received time stays ours | OPC UA carries the source's time [UA Part 4 7.11]; for the turbine gateway it is the time the gateway polled the turbine |
| D4 | NaN or infinity from the device | `Bad`, no value (`null`), reason `InvalidValue` | NaN cannot be shown, 0 must not be substituted (architecture rule 2). What real SCADA systems do — to verify (`docs/questions-for-expert.md`) |
| D5 | Reason next to quality | `QualityReason`: `None`, `NoDataYet`, `CommFailure`, `ConfigError`, `InvalidValue`, `DeviceStale` | "No link" and "wrong address" need different hints in the UI; OPC UA has a similar substatus |
| D6 | "Heartbeat unchanged for 3 polls" | A count of consecutive successful polls where the heartbeat equals the previous reading: 2 is still `Good`, 3 is `Uncertain` | The device tick and the poll both run once a second without synchronisation: one repeat is phase jitter, not a hang |

**Heartbeat wraparound.** The heartbeat is a uint16 register: after 65535 comes 0 (`docs/modbus-map.md`). A step 65535 → 0 is a change like any other, so it must not count towards "unchanged" and must not be treated as a restart or an error. Compare "equal or not equal", never "greater than".

**Priority.** `Bad` > `Uncertain` > `Good`: a lost link wins over a stale heartbeat, an invalid value wins over everything.

### Examples

Poll once a second, `CommLossAfter` = 3 s, heartbeat threshold 3; `t` in seconds. Each example is a unit test.

A. Communication (tag `WTG01.ActivePower`):

| # | Situation | Quality | Value | Reason |
| --- | --- | --- | --- | --- |
| A1 | Start, no poll yet | `Bad` | none | `NoDataYet` |
| A2 | First successful poll at t=0: 1026.46 | `Good` | 1026.46, time 0 | `None` |
| A3 | Success at t=10, failure at t=11 | `Good` | 1026.46, time 10 | `None` |
| A4 | Failures until t=12.999 | `Good` | 1026.46, time 10 | `None` |
| A5 | Failure at t=13 (exactly 3 s) | `Bad` | 1026.46, time 10 — kept | `CommFailure` |
| A6 | Failures until t=60 | `Bad` | 1026.46, time 10 | `CommFailure` |
| A7 | Success at t=61: 1100 | `Good` | 1100, time 61 | `None` |
| A8 | Timeout, connection refused, broken connection | as A3–A6 | — | `CommFailure` |
| A9 | Exception 02 | `Bad` at once | the last value, if any | `ConfigError` |
| A10 | Failure before any value was read (e.g. the device is down at start) | `Bad` at once | none | `CommFailure` — nothing to protect, so say why there is no data |

B. Heartbeat (device level: applies to every tag of the turbine):

| # | Last heartbeat readings | Repeats in a row | Quality |
| --- | --- | --- | --- |
| B1 | 10, 11 | 0 | `Good` |
| B2 | 10, 11, 11 | 1 | `Good` |
| B3 | 10, 11, 11, 11 | 2 | `Good` |
| B4 | 10, 11, 11, 11, 11 | 3 | `Uncertain`, reason `DeviceStale`, the value as read |
| B5 | … 11, 11, 11, 11, 12 | 0 | `Good` |
| B6 | 65534, 65535, 0 | 0 | `Good` (wraparound is a change) |
| B7 | 65535, 65535, 65535, 65535 | 3 | `Uncertain` |
| B8 | 4567, 0 (device restart) | 0 | `Good` |

C. Priority and values:

| # | Situation | Quality | Value | Reason |
| --- | --- | --- | --- | --- |
| C1 | No link for 3 s and a stale heartbeat | `Bad` | last | `CommFailure` |
| C2 | The device sends NaN | `Bad` | none | `InvalidValue` |
| C3 | The device sends +∞ | `Bad` | none | `InvalidValue` |
| C4 | The device sends −0.0 | `Good` | 0 | `None` |
| C5 | NaN, then a normal 1100 | `Good` | 1100 | `None` |

### Invariants of `TagValue`

They hold after any sequence of events; each is checked by a unit test.

| # | Invariant | What it catches |
| --- | --- | --- |
| I1 | No value ⇒ quality `Bad` | "No data" shown as normal |
| I2 | Quality `Good` ⇒ a value that is a finite number | `Good` without a value or with NaN |
| I3 | A value is never NaN or infinity | Device garbage on the screen |
| I4 | No value ⇔ no timestamps | A time without a value, or a value without a time |
| I5 | Going `Bad` because of the link does not change the value or its timestamps | A substituted zero — the main rule of the project |
| I6 | All timestamps are UTC | Time zone and daylight saving mix-ups |
| I7 | `Quality = Good` ⇔ `Reason = None` | Contradictions such as "good, but no link" |

Not an invariant: "`SourceTimestamp` ≤ `ReceivedTimestamp`". Device clocks drift ahead, so such a check would fail on real equipment; with IEC 104 this becomes a scenario.

Later: a `Substituted` flag for manually overridden values (seen in Ignition as "Overridden Points").

## Consequences

- The rules are a pure function over (previous state, poll result, time); time is an argument, so the rules are tested without timers. `FakeTimeProvider` is needed later for the poll loop.
- `CommLossAfter` and the heartbeat threshold are configuration (architecture rule 4).
- Scenarios: S-02 (A5–A7), S-03 (B4–B5, needs a heartbeat freeze switch in the simulator), S-04 (A9), S-06 (A8).
- UI shows quality by shape and label, not by colour alone, and uses the reason for the hint.
