# 0043. Alarms: a state on the server that survives a restart

- Status: Accepted
- Date: 2026-12-27, last changed 2026-12-29

## Context

A yellow bar disappears with the gust, and nobody knows it was there. An operator needs a list of what asks for action, seen or not, and a log. Sources: `docs/research/hmi-alarms/`.

## Decision

Alarms live in `ScadaLab.Operations` (ADR-0040).

| Alarm | Raised | Priority |
| --- | --- | --- |
| Power above the maximum of the type | at once | High |
| Power above rated | after 15 s | Low |
| No data from a turbine: `CommFailure`, `DeviceUnreachable`, `DeviceStale` | with the quality (ADR-0002) | Medium |
| No link to a source with several turbines | instead of theirs | High |

- **It ends after 15 s without the cause.** Delays and priorities are settings, the numbers our assumptions.
- **Three states in the list:** unacknowledged, acknowledged, over but unacknowledged. Acknowledged and over leaves the list. Shelving and suppression: stage 4.
- **The two power alarms are one alarm with a level.** A higher level must be acknowledged again.
- **Missing data neither raises nor ends an alarm** (ADR-0002). While the power is unknown, its alarm stays as it was.
- **The rules are a pure function** of the previous state, the tag and the time.
- **An acknowledgement names the occurrence,** not only the alarm: a late click gets 409 instead of acknowledging what nobody saw.
- **Every transition is a row in a SQLite file of Operations,** kept for 90 days, a setting. The current state is read back from it at the start.
- **A hub sends the whole list with every change.** It is short, so there are no deltas to put together; ADR-0006 stays for tags.
- **The hub also says when the log has new lines,** after they are in the file. The list is sent before that, so it cannot be the sign to read the log.

## Rejected

- **In the browser:** two workstations would have two lists.
- **In the file of History:** it forgets after 48 hours, and a module owns its data (ADR-0013).
- **Without a delay:** every gust is an alarm, and people stop reading the list.

## Consequences

- The log says who acknowledged, by name as it was then (ADR-0044). Lines from before 2026-12-29 do not.
- If the SCADA is down, what happens meanwhile is not in the log.
- To check with a practitioner: missing data.
