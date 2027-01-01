# Frontend audit and work queue

Static review of the HMI, 2027-01-01. Next step: **E. Rendering**. Work through one unchecked item at a time. Update this file after verification. A check on an investigation means the evidence and decision are recorded, even if the decision is to keep the code. A browser check needs native input. Unit tests alone cannot close it.

Use the [architecture guide](../frontend/architecture.md) for design criteria, [data flow](../frontend/data-flow.md) for ownership and recovery, and [invariants](../invariants.md) for test IDs. Paths below start at [the Angular app](../../frontend/apps/hmi/src/app/). [Open questions](../open-questions.md) owns unresolved project decisions. This file tracks the work.

## A. Correctness first

### A1. Current alarm list

- [x] **Enforce the alarm lifecycle on both input paths.** [AlarmList.cs](../../scada/ScadaLab.Operations/Alarms/AlarmList.cs) excludes `Normal`. [AlarmRules.cs](../../scada/ScadaLab.Operations/Alarms/AlarmRules.cs) sets the end time when the cause clears. The [shared mapper](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.mapper.ts) preserves the lifecycle in the HMI. [Screen tests](../../frontend/apps/hmi/src/app/feature/alarms/alarms-screen/alarms-screen.component.spec.ts) cover recovery from incompatible REST lists via SignalR.

- [x] **AL1–AL2. Model the current list in the contract.** [Alarms 2.0.0](../api/alarms-changelog.md) and [the hub](../api/alarms-hub-changelog.md) share three variants. [Serialization tests](../../tests/ScadaLab.Operations.Tests/AlarmResponseTests.cs) compare both paths. The HMI normalises missing active end times to null and accepts the 1.x response during rollout.

| Incoming state | End time in 2.0.0 | Expected current list behaviour |
| --- | --- | --- |
| Unacknowledged | Absent | Offer acknowledgement when permitted |
| Acknowledged | Absent | Keep visible without an action |
| ReturnedUnacknowledged | Required timestamp | Show end time and retain acknowledgement |
| Normal or inconsistent pair | Invalid | Reject the invalid list, retain marked last-known data if available |

- [x] **AL3–AL4. Separate REST mapping and hub validation.** REST feeds the generated DTO to the mapper. SignalR first validates unknown input. [Contract tests](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.schema.spec.ts) check assignability in both directions and identical dates.
- [x] **AL5. Alarm enums and presentation order.** SignalR uses generated conditions and priorities. The HMI orders High first. [Tests](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.schema.spec.ts) compare all three local types to the generated contract and check priority coverage without duplicates. Model imports remain local (ADR-0041).
- [x] **AL10. Occurrence and sequence bounds.** The hub waits for the first scan. Both published counters are positive. [ACK rejects nonpositive numbers](../api/alarms-changelog.md). [HMI tests](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.schema.spec.ts) cover both transports up to the largest safe integer. Chrome blocked ACK on a zero occurrence and recovered via GET.

- [x] **AL9. Recover after an unreadable alarm push.** [AlarmsStore tests](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.spec.ts) cover a quiet hub, repeated errors and cancellation by a valid list. Chrome with intercepted transports blocked ACK, recovered via one extra GET and sent no command.

- [x] **Narrow occurrence contracts.** [The model](../../frontend/apps/hmi/src/app/domain/alarms/model/alarm.ts) and HTTP adapter use `AlarmOccurrenceId` for the key and request. The store retains the subject for messages and tracks attempts independently. Tests cover a replaced occurrence, the POST body and late responses.

### A2. Last-known data outside loaded blocks (LIVE-2)

- [x] **Tag Table.** The [caption](../../frontend/apps/hmi/src/app/feature/tags/tag-table/tag-table.template.html) marks a last-known sequence in text and style outside the loaded table body. Tests cover initial absence, sequence zero, loss, trend navigation and recovery.
- [x] **Login status.** The header, accessible label and [dialog](../../frontend/apps/hmi/src/app/layout/main/login-status/login-status.template.html) distinguish cached identity, confirmed logout and unavailable session. The login page avoids permission claims for stale sessions. Tests cover failed refresh while open, recovery, cancellation, logout and form identity.

### A3. Native interaction (ALARM-1)

- [x] **[GuardedClick](../../frontend/apps/hmi/src/app/ui/guarded-click/guarded-click.directive.ts) in Chrome 159.0.8154.113.** Used DevTools input on the Angular screen with simulated SignalR and intercepted HTTP. No POST on stationary replacement, mid-press replacement, scroll to a different target, changed key on the same button, focus replacement, cancelled touch or replacement during touch. First click, deliberate re-aim, Enter on the focused button and emulated tap each sent one POST for the intended occurrence. The warning was visible at 1440 × 900 and exposed as a polite status in the accessibility tree. Speech output and physical touch hardware were not tested.

## B. Preserve guarantees through projections

- [x] **LabTurbine.** [Lab 2.0.0](../api/lab-changelog.md) models reachability in C#. The generated union replaces the handwritten parser. [Lab API tests](../../frontend/apps/hmi/src/app/domain/lab/api/lab.api.spec.ts) protect narrowing. Check the published wind independently of overrides.
- [x] **TurbineView.** [The diagram projection](../../frontend/apps/hmi/src/app/feature/fault-injection/farm-diagram/turbine-view.ts) retains the original `TagValue` or null. Only Good readings contribute to the sum. Tests cover scale limits, independent zones, missing tags, never-measured values and load display by quality. Chrome 159 with a simulated snapshot showed distinct labels for all cases and counted Good zero in the reliable total.
- [x] **HistorySpan and TrendSpan.** [The history contract](../../scada/ScadaLab.History/Reading/TagHistoryResponse.cs) requires min, max and mean together. The mapper rejects partial statistics. Separate flat domain and UI unions preserve the guarantee through chart geometry. Tests cover invalid combinations and scale calculation. Chrome 159 cursor readings on simulated history distinguished zero, a retained Bad value, no reading and a collection gap.

## C. Recovery and action identity

- [x] **Bound telemetry buffering.** Local sample in 10 s with 40 tags measured 10 messages and 115 changes (peak 13 per message). A 5 s read spans about 50 server windows. Allow bursts up to 128 messages and large batches up to 10,000 total changes per read. [TelemetrySync](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry-sync.ts) tests cover both limits. Store tests verify cancellation, stale display, backoff and recovery with a fresh snapshot and newer deltas.
- [x] **Lab changes from another client.** Two Chrome tabs with a shared intercepted API. One set WTG02 wind to 26 m/s. The other picked it up on its next visible poll without telemetry or manual refresh. [Store tests](../../frontend/apps/hmi/src/app/domain/lab/state/lab.store.spec.ts) cover recovery, overlapping requests, wake-up and destruction. See [ADR-0035](../decisions/0035-lab-service.md).
- [x] **Lab command outcomes.** Chrome with an intercepted Lab API applied a 26 m/s wind hold and withheld the response. One PUT, a read after timeout and a later poll. The list showed the hold while the outcome stayed unknown. [Store tests](../../frontend/apps/hmi/src/app/domain/lab/state/lab.store.spec.ts) cover refusal, missing replies, independent issues and stale guards (CMD-1–3).
- [x] **Check reusable controls.** Chrome with intercepted Lab requests reproduced a reversed wind toggle and connection and power commands sent to a different turbine. [TurbineFaults](../../frontend/apps/hmi/src/app/feature/fault-injection/turbine-faults/turbine-faults.template.html) keys each press by target and operation. Native mouse and Space changes now send nothing. A stable refresh preserves the press. Held Enter sends once and a fresh press works. Rechecked alarm mouse, keyboard and touch interactions.

## D. Presentation and automated checks

- [x] **Spacing.** Fault Injection and screen title use [foundation spacing](../../frontend/apps/hmi/src/styles/tokens/foundation.css). Chrome at 1440, 1024, 768 and 390 × 900, both themes, all three densities and 16/20 px root fonts. At 16 px the measured gaps and heights match. At 20 px gaps stay fixed while text scales. No new overflow or button overlap.
- [x] **Browser review.** Chrome 159 with simulated HTTP and SignalR, Overview, Tags (76-character name), Alarms, Trends, Fault Injection and the login dialog. Both themes, all three densities, widths 1440, 1024, 768 and 390 at height 900. Sampled opaque text on solid backgrounds met 4.5:1. This excludes charts, translucent layers and non-text contrast.
  - Keyboard at 390 × 900. Escape returned focus to the user button after Tab moved from login to password (dialog opened at 1440). Two Enter presses on Acknowledge while holding the response produced one request and kept focus. A failed Lab refresh (502) plus disconnected hubs left the last readings visible, commands disabled and both warnings present.
  - Responsive layout work is deferred. Tablet support remains undecided pending a concrete use case. No page overflow at 1024 or 1440. Horizontal scrolling at 768 and 390 and the overflowing fault panel at 390 require no changes in this audit.
- [x] **CI.** [The frontend job](../../.github/workflows/ci.yml) runs `pnpm lint` and `pnpm test --watch=false` before the production HMI build. Verified locally with a fresh install and Nx cache disabled. A debugger statement failed lint. A failing assertion passed lint and failed the test step. Both checks and the API and HMI builds passed without the probes. Client generation stays in its own job.

## E. Measure before optimising

- [x] **Tags rendering baseline.** Angular development build, Chrome 159, 1440 × 900. Replay a 40-tag farm snapshot in an isolated tab. Initialise eight ActivePower tags as Good, then send zero or 12 synthetic TagsChanged batches over six seconds (2 Hz), changing one or eight ActivePower values per batch. Count Angular template updates, row identity and href mutations. Compare CDP ScriptDuration and sampled allocations (4 KiB sampling interval) with a temporary per-name lookup returning stable query parameters.
  - Idle used 4 ms of script time. With one turbine changing, two runs used 89–108 ms and approximately 8.6–9.4 MiB allocated versus 23–24 ms and 0.76–0.93 MiB with stable parameters. Eight turbines used 102 versus 30 ms. The eight-turbine baseline allocation sample was invalid. These are instrumented development measurements.
  - All 40 rows survived. No href changed. Each active run had 24 TagTable template updates and 960 trendParams calls. TagValueDisplay updated 12 or 96 times respectively. Router URL construction stood out in the original allocation profile.
- [x] **Tags link parameters.** A pure pipe takes only the tag name and uses TREND_PARAMS. The RouterLink identity test failed before the change and passed afterwards. Repeating the trace gave 18–23 ms and about 0.8 MiB for one turbine, 31 ms for eight (allocation sample invalid). All 40 rows survived. The first link opened `/trends?tag=WTG01.ActivePower`.
- [ ] **Rendering.** Use the [farm setup](../../COMMANDS.md). Record build mode, browser, tag count, update rate and trace duration. Compare idle, one changing turbine and a burst. Inspect Angular checks, scripting time, allocations and DOM reuse. Candidates include sorted tag names in Trends, rebuilt Overview feeders, diagram views and AlarmView projections on pending changes. Change only a measured bottleneck and repeat the same trace.
- [ ] **Lifetime and delivery.** Repeat route changes, chart zoom and resize, reconnect and logout. Check retained canvases, observers, active subscriptions, duplicate reads and heap after collection. Compare cold startup and lazy chunks using `pnpm check:agents --build`. Record a baseline before changing provider scopes, RxJS operators or chunk boundaries.

## Reviewed and retained

- [x] Keep `Loadable`, `TagValue`, `TelemetrySync` variants, `HistoryPeriod`, `SessionState`, `OverviewTurbine` and nullable historical log users. Keep local `AlarmView` and `FarmOutput` constructors with tests. Pending and unavailable can coexist.
- [x] Alarms and Lab recheck eligibility at dispatch, track independent commands and retain separate failures. Alarm confirmation has bounded recovery. The table consumes prepared values. Gesture handling lives in a directive.
- [x] Static review found no remaining double callback invocation in feature templates. Keep stable collection keys, screen-scoped `LabStore` and `TrendsView`, same-tag history retention, DOM effects and explicit subscription teardown. Overview already distinguishes stale structure from stale telemetry. Browser measurements remain in D and E.

After each code step run the applicable [frontend checks](../../frontend/AGENTS.md#verification). At final review reconcile [invariants](../invariants.md) and open questions, then record any remaining limitations here.
