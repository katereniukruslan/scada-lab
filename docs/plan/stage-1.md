# Stage 1 — core, Modbus and dashboard: work plan

Acceptance criteria: `docs/concept/01-concept.md`, section "Stage 1". Stage 0 is accepted separately, by its [checklist](../lab/acceptance-stage-0.md): until `v0.1`, code of stage 1 does not go into `main`.

## Already there

Built early, in stage 0: the farm of 8 turbines, Overview with expected power, live updates, quality marks, faults from the Lab screen (`stage-0.md`).

## Order

Agreed 2026-12-26. Each step ends with a scenario.

1. **History:** the values of all tags in SQLite, through a restart ([ADR-0042](../decisions/0042-history-every-change-with-its-time.md)).
2. **Trends:** a chart of a tag over the last hours, with gaps and quality. The history API is designed here, with its first user.
3. **Alarms:** lost communication and too much power; list, acknowledgement, log ([notes](../research/hmi-alarms/notes.md)).
4. **Modbus inspector:** request and response in hex, dissected by field, the parser under unit tests. To decide: which device it talks to when the farm is behind the gateway.
5. **Model and dashboard:** turbine modes, a bay meter, load factor, energy of the day.
6. **Scenarios 1 and 2 in the UI, the report.** Whether the report waits for stage 5 is open.

Also a criterion: another Modbus source, e.g. OpenPLC, needs only a configuration change. An experiment, at any time.

## Step 1. History

- [x] ADR-0042 accepted
- [x] `ChangedAt` in `TagChange`, with tests
- [x] The project `ScadaLab.History` with its tables and first migration
- [x] The writer: batches, periods, a failing disk
- [x] Deleting old rows; the file in a Docker volume
- [x] A scenario ([S-19](../lab/scenarios.md)) and the new terms in the glossary

### Examples, to become the tests

What was the power of WTG01? Times are `ChangedAt`.

| # | Situation | History says |
| --- | --- | --- |
| K1 | 1,000 kW at 10:00:00, 1,200 kW at 10:00:05 | At 10:00:03 1,000 kW `Good`; at 10:00:05 exactly 1,200 kW |
| K2 | 1,000 kW at 10:00:00, then unchanged until 10:10 | One row; at 10:09 still 1,000 kW `Good` |
| K3 | The link is lost; `Bad` since 10:00:08, the value was read at 10:00:05 | At 10:00:07 `Good`, at 10:00:08 `Bad` with the last value |
| K4 | The turbine is back at 10:01:00 | At 10:01:00 `Good` with the new value |
| K5 | The SCADA stops at 10:00 and starts at 10:30 | At 10:15 nothing: a gap, neither 0 nor the last value |
| K6 | The first poll after a start has not finished | `Bad (NoDataYet)`, no value |
| K7 | The SCADA crashes between two writes | The period ends at its last write; at most about a second is missing |
| K8 | The disk refuses writes for 20 s | Nothing is missing, live data never stopped |
| K9 | The disk refuses writes for 2 minutes | A gap, then a new period; live data never stopped |
| K10 | A time range starts between two changes | The row before its left edge is included |
| K11 | Two changes of a tag in one batch | Two rows, in their order |
| K12 | A change is older than 48 h but still holds | It stays until a newer row is old enough too |
| K13 | The SCADA process stands still for more than 10 s: a paused container, a sleeping laptop | A gap: nobody polled meanwhile |

## Step 2. Trends

One tag and a range of time on a screen of its own, drawn by uPlot behind our own component (ADR-0033). The server merges the changes into spans, so the browser gets about as much as it can draw.

- [x] The server: spans, the endpoint, the `history` document
- [x] The chart in `ui/`: spans in, steps, gaps and quality out
- [x] The screen: tag and range in the URL, a link from Tags
- [x] The live edge: a new request 5 s after every answer, none while the page is hidden
- [x] Accessibility: the cursor by keyboard, a summary in words; S-19 on the chart
- [x] One line, the mean, in a band from the lowest to the highest value
- [x] Zoom: a period by drag, by keyboard or by buttons, in the URL; the server gives it in more detail

### Examples, to become the tests

A range is divided into `points` places.

| # | Situation | Answer |
| --- | --- | --- |
| T1 | Not more changes than places | A span for each, `min` = `max` |
| T2 | More changes than places | Short neighbours in one place are merged; a peak stays in `max` |
| T3 | One second of `Bad` in a day | A span of its own |
| T4 | The SCADA was not running | No span |
| T5 | The range starts between two changes | The first span starts at the left edge |
| T6 | `Bad` without a value | A span without `min` and `max`, not 0 |
| T7 | An unknown tag | 404 |
| T8 | A value that held for an hour after many short ones | A span of its own: the short ones do not look an hour long |
| T9 | 1,000 kW for 9 s and 4,000 kW for 1 s in one place | `mean` 1,300, not 2,500: by time, not by the number of changes |

## Step 3. Alarms

- [x] [ADR-0043](../decisions/0043-alarms-with-a-life-of-their-own.md) accepted
- [x] The rules: states and delays, a pure function with the tests below
- [x] The log in SQLite, the state back after a restart
- [x] The `alarms` document: the list, the log, the acknowledgement; the hub
- [x] The Alarms screen; the count by priority in the header
- [ ] Scenario S-20, the new terms in the glossary

### Examples, to become the tests

| # | Situation | Alarm |
| --- | --- | --- |
| M1 | Above rated for 14 s, then normal | None |
| M2 | Above rated for 15 s | Unacknowledged, low |
| M3 | Acknowledged, then normal for 15 s | Leaves the list; both moments are in the log |
| M4 | Normal for 15 s, nobody acknowledged | Over, stays in the list until acknowledged |
| M5 | M4, then above rated again for 15 s | Unacknowledged again, a new occurrence |
| M6 | Low and acknowledged, then above the maximum | High and unacknowledged at once |
| M7 | Active, then normal for 14 s, then above again | The same occurrence, no new row |
| M8 | Active, then the link is lost | Stays active; a second alarm: no data |
| M9 | Above rated for 10 s, a lost link, above rated again | The 15 s start again |
| M10 | The gateway of 8 turbines is lost | One alarm, not 8 |
| M11 | An acknowledgement of an older occurrence | 409, nothing changes |
| M12 | A restart of the SCADA with an acknowledged alarm, the cause still there | Still acknowledged, no new row |
| M13 | A restart, the cause gone meanwhile | Ends 15 s after the first good value |

## Roles, before the first control command

[ADR-0044](../decisions/0044-rbac-permissions-users-sessions.md), moved from stage 3 on 2026-12-28.

- [ ] Users, roles and permissions in `access.db`, the password check
- [ ] Users from the terminal; login, logout, the session; the audit log
- [ ] Failed logins slow down and raise an alarm; the account of a workstation under the operator's
- [ ] Every endpoint and hub closed by default, with a test over all of them
- [ ] The acknowledgement: permission, the user's name in the log of alarms
- [ ] Angular: login and the user in the header
- [ ] Angular: what a viewer sees; the login before anything else once the API is closed
- [ ] A scenario: a viewer sends an acknowledgement with `curl`

### Examples, to become the tests

| # | Situation | Answer |
| --- | --- | --- |
| R1 | A user without a role | No permission, not even `plant.read` |
| R2 | Viewer; Operator; Engineer | Exactly the column of the ADR-0044 table |
| R3 | Engineer and Operator together | The permissions of both |
| R4 | The right login and password | The user with the roles |
| R5 | A wrong password; an unknown login; a disabled user | The same answer: nobody |
| R6 | `Anna` and `anna` | One login |
| R7 | A login that is taken, also by a disabled user | Refused |
| R8 | A password of 11 characters; of 12 | Refused; accepted |
| R9 | A restart of the SCADA | The users are still there |
| R10 | The file | No password in it; readable only by its owner |
| L1 | `POST /api/v1/session` with the right password | 200, the name and permissions, a cookie `HttpOnly`, `Secure`, `SameSite=Strict` |
| L2 | A wrong password, an unknown login | The same 401, no cookie; both in the audit log, without what was typed |
| L3 | `GET /api/v1/session` with the cookie; without; with an invented one | 200; 401; 401 |
| L4 | A restart of the SCADA | The cookie still works |
| L5 | Logout, then the old cookie | 401 |
| L6 | The user is disabled while logged in | 401 with the next request |
| L7 | Piotr logs in over Anna | A new cookie, Anna's is dead; the audit log has both |
| L8 | The file `access.db` | No key of a session in it |
| C1 | Any endpoint or hub without a session | 401 |
| C2 | A viewer reads; a viewer acknowledges | 200; 403 and a line in the audit log |
| C3 | An operator acknowledges | Allowed |
| C4 | An endpoint that names no permission | 403 for everybody |
| C5 | A user is disabled while a hub is open | The hub closes within seconds; those of others stay |
| C6 | A login while there are no users | 409, which says so |
| C7 | The file cannot be read | `GET /api/v1/session` 503, the operator stays; everything else 401 |
