# Screens, routes and state — inventory (draft)

Status: draft for review, 2026-12-15. The rules below are read off the table, not decided yet; the decision goes into an ADR before the first new screen of stage 1 (`docs/open-questions.md`).

Why: with one screen any structure works. Stage 1 adds the overview, alarms, the Modbus inspector and a second live channel; the questions "is a screen a route", "whose state is this", "when is a channel open" get answered once, from all screens at once, not one screen at a time.

Sources: features OPS-01…11 and LAB-01…09 (`docs/concept/01-concept.md`), ISA-101 levels (`docs/concept/04-hmi-references.md`), the shell and the planned screens (ADR-0023), sub-features by navigation level (`docs/frontend-architecture.md`), realtime (ADR-0006, ADR-0025, one hub per module in `docs/open-questions.md`).

## Terms used here

- **Screen** — a display the operator navigates to (ISA-101: display); has a title in the shell (`describeScreen`, ADR-0023).
- **Overlay** — something shown over a screen without leaving it: a faceplate popup, a dialog, the Learning mode panel.
- **Mode** — changes every screen at once: replay (LAB-09), Learning mode (LAB-01).
- **Domain state** — server data of one domain (`domain/<name>/`): tags, alarms, events.
- **View state** — how this screen shows it: filter, sort, period, selected tags, zoom.
- **Channel** — a live connection to one hub (`ChannelRegistry`); *always* or *on demand*.

## Inventory

`?` marks a cell that is a choice still to make; the numbers point to the open points below.

| Screen | Feature, stage | ISA-101 | URL (draft) | Domains | Live channels | View state | State scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Overview | OPS-01, 1 | L1 | `/overview` | telemetry (power, wind, modes), alarms (per turbine), energy of the day | telemetry, alarms | — | app |
| Wind farm diagram | OPS-02 (first part), 0 | L2 | `/farm-diagram` | telemetry (power per turbine), layout (constant) | telemetry | — | app |
| Single-line diagram | OPS-02, 2 | L2 | `/diagram` | topology (config), telemetry (switch positions), alarms | telemetry, alarms | zoom, pan, selected element | app; zoom — screen instance |
| Turbine faceplate | —, 2 | L3 | `/turbines/:id` + tabs `overview`, `events`, `diagnostics` (child routes) | telemetry of one turbine, alarms, events | telemetry (one turbine? **5**) | tab (URL) | app |
| Breaker faceplate | OPS-03, 2–3 | L3 | overlay over `/diagram`? **1** | telemetry (position), interlocks, commands | telemetry, command results | select → execute in progress | command — app? **6** |
| Alarms | OPS-04, 1 | — | `/alarms?priority=…&state=…` | alarms | alarms | filters (URL) | app |
| Sequence of events | OPS-05, 4 | — | `/events?from=…&to=…` | events (journal) | events, on demand; or history only? **7** | period, filters (URL) | feature |
| Trends | OPS-06, 1, 5 | — | `/trends?tags=…&from=…&to=…` | history (REST), telemetry of the chosen tags | telemetry (chosen tags) **5** | tags, period, zoom (URL) | feature |
| Reports | OPS-07, 1, 5 | — | `/reports/:kind?period=…` | reports (REST, long requests) | — | kind, period (URL) | feature |
| Dispatcher commands | OPS-08, 6 | L1–2 | panel on `/overview`? **1** | setpoints, commands | command results | form | command — app? **6** |
| Tags | —, 0 | L4 | `/diagnostics/tags?device=…&deviations=1` (now `/tags`) | telemetry (all) | telemetry | filters (URL) | app |
| System status | takeaway 2, after 0 | — | `/system` | health, device links, browser channels one by one | telemetry (quality) or polling | — | feature |
| Users and roles | OPS-09, 3 | — | `/system/users` | users (REST) | — | form | feature |
| Configuration | OPS-10, 1, 5 | — | `/system/config/...` | configuration (REST) | — | form, unsaved edits | screen instance |
| Modbus inspector | LAB-02, 1 | — | `/lab/modbus` | lab: request/response (REST), frames | frames, on demand, may drop | request form | feature |
| IEC 104 inspector | LAB-03, 3 | — | `/lab/iec104` | lab: APDU stream | frames, on demand, may drop | filters | feature |
| Lesson scenarios | LAB-04, 1 | — | `/lab/scenarios/:id` | scenarios, simulator control (ADR-0024) | scenario progress, on demand | current step (URL) | feature |
| Fault injection | LAB-05, 0, 1, 4 | — | `/lab/faults` | lab (Lab service, ADR-0035), telemetry | telemetry | — | lab: screen instance |
| Glossary | LAB-06, 1 | — | `/lab/glossary/:term` | static content | — | — | none |
| Mapping table | LAB-08, 3 | — | `/lab/mapping` | configuration (REST) | — | filters (URL) | feature |

Not screens, but they shape the structure:

| What | Feature | Kind | Consequence |
| --- | --- | --- | --- |
| Shell: header (link status, alarm counts by priority, clock), menu, screen title | ADR-0023, OPS-04 | shell (`layout/main/shell`), around every screen | alarms are domain state of the app and their channel is always open; the link status only observes channels (`ConnectionStore`) |
| Learning mode: "what is happening here" panel, value trace | LAB-01, 1 | mode + overlay | a toggle of the app; the trace of one value is loaded on demand, from any screen |
| Replay of a recorded session | LAB-09, 1–2 | mode | replaces the sources of **every** domain at once (snapshot and live ports) → the ports are chosen in `app.config.ts`, the domains do not know |
| Command confirmation | OPS-03 | overlay (dialog) | never a route: a link must not lead into the middle of a command |

## Rules the table suggests (draft)

1. **A screen is the content of a route, never the frame.** The shell owns the header, the menu and the screen title (`CurrentScreen` reads the title from the route); a screen supplies its content and its route data only.
2. **A screen is a route.** Every row has a URL: an operator can bookmark it, send it to a colleague, use Back; the shell's title and the ISA-101 path (`Overview › WTG03 › Tags`) come from the route. Tabs of a screen are child routes. Overlays are not routes, except possibly faceplates (**1**).
3. **View state worth sharing lives in the URL** (filters, period, chosen tags, tab); transient view state (hover, an expanded row, zoom) lives in signals of the screen component. Test: "would a colleague opening my link need it?"
4. **Ownership (ADR-0028).** A domain owns shared live state and exposes resources for reads. Features use local signals or a component service. The Router owns applied query parameters.
5. **A channel's life is not its state's life** (**3**). Alarms: always open. Telemetry: in practice always while an Operations screen is open. Inspector frames, scenario progress: open while their screen is.
6. **Composition (ADR-0028).** Combine domain signals in the component or its service. Features have no API adapters or stores.
7. **Modes are app scope** (replay, Learning mode): they cut across all screens, so their switches sit with the ports in `app.config.ts`.

## Open points

1. **Faceplate: route or overlay.** ISA-101 HMIs often open a faceplate over the overview or the diagram without leaving it. As a route (`/turbines/WTG03`, or an auxiliary outlet `/diagram(faceplate:Q2)`) it can be linked and closed with Back; as a dialog it cannot. Look at how Ignition and other reviewed systems do it before deciding (`docs/concept/04-hmi-references.md`).
2. **Several monitors.** A control room shows several screens at once; in the browser that is several windows, each a separate app with its own state and connections (N windows = N connections, rule 5 holds per window only). Accept, or share one connection between windows (SharedWorker, BroadcastChannel)? To measure, not to build now.
3. **Channel lifetime.** Count the consumers of a channel; close it when the last one leaves, after a grace period against flicker on navigation (RxJS `share({ resetOnRefCountZero: () => timer(…) })`). `ChannelRegistry` cannot close a channel today. Route injectors are not destroyed by default; `withAutoCleanupInjectors()` (Angular ≥ 22.2, opt-in) destroys those of inactive routes with the default reuse strategy (`@angular/router` 22.3.3, `router.d.ts`, `BaseRouteReuseStrategy.shouldDestroyInjector`).
4. **The link status per channel.** The header shows the worst open channel (`worstOf`); which channel is broken must be visible somewhere — the System screen or a tooltip on the indicator.
5. **What a screen subscribes to.** A faceplate needs one turbine, a trend a few tags; the telemetry hub sends every change of every tag to every browser. Server-side groups ("subscribe me to WTG03") or a filter on the client — together with "Live data at scale" in `docs/open-questions.md`.
6. **A command in progress.** Select → execute must survive closing the dialog and navigating away: the operator must still see that a command is pending and how it ended. Likely app scope in an operations domain, with the busy state ended by `finalize` (`docs/open-questions.md`, commands). Stage 2.
7. **Events: live or history.** Does the event screen append new events live, or show a period from history with a "new events" mark? Affects whether the events channel exists at all. Stage 4.
8. **Learning mode in every screen.** The panel and the value trace need a hook in every screen and in `hmi-live-value`; where the trace is loaded from (a Lab endpoint that only observes Acquisition, LAB-01). Stage 1.
9. **Names in the screen path.** The shell shows `Overview › WTG03 › Tags`; "WTG03" comes from data, not from route config. A route resolver, or the screen telling `CurrentScreen`? Stage 1, with the second turbine.
