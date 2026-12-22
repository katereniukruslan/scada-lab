# Open questions

One list of everything unresolved. The "When" column shows whether a question blocks current work. A resolved question moves to "Resolved" with a link to the ADR or document.

## To decide soon

| Question | When | How we decide | Note |
| --- | --- | --- | --- |
| How unit tests run in Nx libraries | The app's Angular CLI unit-test builder runs library specs too (`include`), no `vitest-analog`; libraries are test inputs of the app | 2026-12-14 | ADR-0020, Deviations |
| Which frontend code becomes an Nx library | Only pure domain logic (`libs/domain/<domain>`) and the generated client; the ADR-0014 layers stay folders of the app. Revised 2026-12-15: the domain moved into `domain/<name>/` (one domain split across two places was harder to read) | 2026-12-14 | ADR-0021 |
| Order after stage 0: mimic diagram before reports? | End of stage 0 | Concept update | Proposal: diagram + Modbus inspector is the "showcase minimum"; Excel report → stage 5 |
| Commit scopes (`scada`, `simulator`, `frontend`, `docs`, `ci`) | Step 0 | A line in `AGENTS.md` | |

## Stage 0 plan

| Question | When | How we decide |
| --- | --- | --- |
| Screens, routes and client state: is a screen a route, which state is app / feature / screen scope, when a channel opens and closes, faceplates, several monitors, what a screen subscribes to. Inventory and draft rules in `docs/frontend-screens.md` | Before the first new screen of stage 1 (overview, alarms or the Modbus inspector) | Review the inventory → ADR |
| Limit buffered deltas during a prolonged snapshot outage. TagStore now exposes stale values and the retry error (ADR-0028). | Before scaling up | Test a bounded buffer and safe restart without losing changes. |
| Plant summary on the overview (output of the plant, energy of the day): a calculated tag on the server, or a sum in the browser? A sum in the browser has no quality of its own (one Bad turbine?) and differs per tab; a server tag has a quality rule and history | With the second turbine | ADR, when the overview gets its summary |
| A tag's device is read from its name (`WTG01.ActivePower` → `WTG01`, `deviceOf` in `domain/telemetry/model/device.ts`). Enough while names follow the glossary; or the server sends the device with the tag (a contract change, ADR-0018)? | When a tag name breaks the rule, or stage 1 | Decide with the second device type (substation meter) |
| E4 (ADR-0031): how a turbine node loses its management `eth0` when the image has no `ip` (candidate in `field/field`: a helper container that joins the node's network namespace; works on `plant` at deploy and after a power cycle, 2026-12-20: OVS picks the re-laid port up by name); how `docker exec` reaches the service port without `curl` (decided 2026-12-20: the client is built into the simulator, `dotnet ScadaLab.Simulator.dll ctl …`, used by `field freeze`, ADR-0032) | E4 topology step; the second point at the service port step | An experiment on `plant` |

## Waiting for their stage

| Question | When |
| --- | --- |
| Theme: a workstation setting or a user's. Today `localStorage` through `BrowserStorage` keeps it per browser (control-room lighting belongs to the room); with authentication a personal setting would move to the server, or the site fixes it (`userCanSwitch: false`). ADR-0033 | With authentication |
| SCADA link beyond up/down: a silent link (connected, no messages; like a device heartbeat, ADR-0002) and the browser clock's offset to the server (for "value age" and alarm times in UTC). Confirmed by S-07 (2026-12-15); the link part is solved by ADR-0025 (a silent server is lost after 10 s). Open: our own heartbeat in the data, to tell "the server is alive but its data is stuck" (ADR-0025, option 3) | Stage 1 |
| A contract break turns into a snapshot storm: every malformed hub message makes `TagStore` start over and request `GET /api/v1/tags`; with a server that always sends a newer shape, that is one request per message while the header says `Connected`. Tell a lasting failure from a single one, limit the rate, and say "incompatible server version" (ADR-0018) | Stage 1, before the first breaking change of a hub |
| Accept ADR-0024 (scenario engine): simulator control API, runner, JSON scenario files, Toxiproxy and Playwright with consent; how LAB-04 runs from the UI without the SCADA calling the simulator | Start of stage 1 |
| Network faults in CI scenarios: the Containerlab field (ADR-0031) does not run in CI; Toxiproxy (ADR-0024, option 3 of ADR-0031) or no network scenarios in CI | When scenarios run in CI (ADR-0024) |
| Network lab cases (broadcast storm, ring failover under STP and RSTP, silent link failure; `plant/network-lab/`) as LAB-04 scenarios in the UI: a ring diagram with port roles and a timeline next to tag quality. How the UI gets port states from the Containerlab lab without the SCADA learning that its source is a simulation (E4, ADR-0024) | Stage 1, with the scenario engine (ADR-0024) |
| Commands (OPS-03, select → execute): the button stays busy from the click until the result is confirmed — on success, error, timeout and cancel alike — so a second click never repeats a command against a stale label. One observable chain with `finalize` ending the busy state, rather than a flag cleared in each callback | Stage 2, with switching |
| Live data at scale (NFR-04: 1,000 tags once a second): the hub sends one `TagChanged` per change, while ADR-0006 speaks of a version per update batch. Batch messages on the server (a contract change of the hub), apply deltas once per frame on the client, a signal per tag, subscriptions per screen? Measure first with 8 turbines | Stage 1, after the first measurements |
| Time on screens: is UTC (ADR-0023) the practice in EU power control rooms, or local time with UTC in logs? Check against sources (ENTSO-E, PSE, IEC 61850 timestamps) into `docs/research/hmi-isa101/` | Stage 1, before the alarm list |
| Project name | Before the repository goes public |
| OPC UA library for the gateway and the SCADA adapter (ADR-0034): OPC Foundation UA .NET Standard is MIT since 2025-12-04 (checked: `LICENSE`, nuspec 2.0.4 and its dependencies, `docs/research/opc-ua/`); chosen 2026-12-22: UA-.NETStandard 2.0.4, ADR-0034 | Before the gateway step, stage 0 |
| License: MIT for code (GPL if we use lib60870/libiec61850); documentation MIT or CC BY 4.0. Without a LICENSE file, "all rights reserved" applies | Before the repository goes public; revisit at stage 3 |
| IEC 104: lib60870.NET (GPL) or our own parser (MIT) | Stage 3 |
| "Telecontrol unavailable" as a status separate from value quality | Stages 2–3 (`docs/research/ics-security/`) |
| Where to host the demo | After stage 0 (`docs/deployment.md`) |
| Does the European Accessibility Act apply to industrial B2B software (SCADA)? | Research, no deadline (ADR-0016) |
| Shared types between frontend domains: when a second domain (alarms) needs `DataQuality`, is it the published language of `domain/telemetry` or a shared kernel; does a per-context Nx/DDD layout (`domain` / `data-access`) pay off (ADR-0020, option 4; Steyer, "All about DDD for Angular & Frontend Architectures", 2025) | Stage 2, with the second domain |
| Micro-frontends with Nx: what Nx and Angular recommend now (Module Federation generators are gone from `@nx/angular` 24.1.1; Native Federation claims unverified) | After stage 0, separate ADR |
| Find a power-industry practitioner | Ongoing (`docs/questions-for-expert.md`) |
| SCADA server redundancy (hot standby) and how real SCADA systems separate data acquisition (FEP, gateways, edge) | Research after stage 0 (ADR-0013, "Consequences") |
| EU and PSE requirements for wind farms (NC RfG, IRiESP) | Before stage 3 (research) |
| Check the Operations features against 5–10 job postings | Private notes |
| LAB-09 session recording and replay: file format (a SQLite file is the first candidate: one file, SQL inside, ADR-0009), what exactly is recorded, how replay feeds the same screens without touching live data, size of a recording | Start of stage 1, before the History module (ADR needed) |
| Acquisition port for a protocol that reports by itself: `IDeviceReader` is built around polling (`ReadAsync` on a period). IEC 104 sends spontaneous changes plus general interrogation — extend the port to a stream of `ReadOutcome` events, or add a second port? Check against IEC 60870-5-104 before deciding (ADR-0013, "Inside Acquisition") | Start of stage 3, before the IEC 104 adapter (ADR needed) |
| Each protocol validates its own settings: the Modbus checks (host, port, Unit ID, tags) still live in `Configuration/AcquisitionOptionsValidator`; move them to `Modbus/ModbusOptionsValidator` so an adapter owns both its settings and their checks | Together with the IEC 104 adapter, stage 3 |
| Simulator control interface for Lab fault injection. **Decided direction (2026-12-14):** a separate control interface of the simulator, not a path through Acquisition — a fault happens in the field and the SCADA detects it (LAB-05). **Decided 2026-12-20 (ADR-0032):** HTTP over a Unix domain socket inside the simulator (the service port), reached by a lab tool on the same machine or with `docker exec`; freeze switches at runtime, hang, stuck and wind follow. Open: how LAB-04 in the UI calls it without the SCADA reaching the simulator (a Lab service outside the SCADA, ADR-0024) | When scenarios appear in the UI |
| An unreachable device costs a full connect timeout on every poll (`Connect` in FluentModbus is synchronous). Poll it less often after repeated failures — a circuit breaker: open after N failures in a row, one probe after a cooldown. Only `NoAnswer` counts as a failure; an exception response (`Exception(code)`) says nothing about the link and counts as neither. While open, reads return `CommFailed` without a request, so the data quality rules (Bad after `CommLossAfter`) keep working unchanged. To verify: how industrial drivers handle it (possibly called auto-demotion in some products), before choosing the thresholds | Stage 1, with 8 turbines |
| Module = project for every SCADA module (ADR-0013 leaves it open: "separate project, or folder plus architecture test"). Recommendation: a separate project for each — the compiler keeps `internal` and forbids cycles between modules, and `PrivateAssets` hides each module's library (History's database package like FluentModbus in Acquisition). No shared `Contracts` project: a module's contract lives in the module | Start of stage 1, before the first new module; record in ADR-0013 under Deviations |
| SCADA health: what "healthy" means for a SCADA. Stage 0 has only `GET /health` (the process answers). Ideas from 2026-12-14 to start from: `/health/live` (process) and `/health/ready` (checks contributed by modules, worst status wins); a lost device link is at most `Degraded`, never `Unhealthy` — the SCADA showing `Bad` works correctly and a restart would not bring the link back; `Unhealthy` only when the SCADA itself is broken (its own database, stage 1). Who reads it: Docker, monitoring, the operator (the operator reads device links from the telemetry API, not from `/health`). To verify against how real SCADA systems monitor themselves | Stage 1, with 8 turbines and the database |
| Report by exception on screen (ADR-0006, Deviations 2026-12-14): a value's timestamps say when it became what it is, freshness is shown by quality. Decide with the screen: what the operator sees for a value that has not changed for long ("since 09:14"?), whether "last read" is needed at all, deadband per tag (stage 1) | Week 3, the tag table step |
| Control commands pipeline (stage 2: setpoint, start/stop): every command needs role check, interlock check, select before operate and audit — cross-cutting logic around each handler. Options: our own small `ICommandHandler<T>` with decorators (no package, the principle stays visible) or MediatR with pipeline behaviors (common in .NET job postings; reportedly commercial since 2025, license to verify). CQRS in its light form: commands and queries as separate handlers, one database. Glossary trap: a SCADA command is telecontrol (e.g. C_SC_NA_1 in IEC 104), a CQRS command is any state change — name them apart (e.g. `ControlCommand`) | Stage 2, ADR needed |

## Resolved

| Question | Decision | Date | Where |
| --- | --- | --- | --- |
| Screen loading and errors | Domain-owned state, core/errors and simple UI components replace DataState | 2026-12-16 | ADR-0028 |
| A hung SCADA shows a promise instead of the truth (`Live` for 30 s, `Reconnecting…` for minutes, endless `Connecting…`; S-07) | Keep-alive 3 s and timeout 10 s on both sides, 5 s for SignalR's HTTP requests and for the snapshot | 2026-12-15 | ADR-0025 |
| One SignalR hub for everything or one per module | One hub per server module (Acquisition → `/hubs/telemetry`, later alarms their own); several messages inside one hub. Why: a contract and its version per module (ADR-0018), access per hub (ADR-0010), a channel opens only where a screen needs it. Cost: no common order across hubs — events (SOE, stage 4) are ordered by their source timestamps, not by arrival; partial failures are shown per channel. `ChannelRegistry` already opens one connection per path. Revisit if measurements with 8 turbines show a problem | 2026-12-15 | This table; into an ADR with the second hub |
| UI kit and how it is wrapped | Angular Aria (and approved CDK entry points) for behaviour, our own egui-style CSS kit for the look, inside the app (`apps/hmi/src/styles`); native elements with kit classes, components only by meaning; Siemens iX removed. Earlier: Siemens iX behind `libs/ui-kit` (2026-12-14, ADR-0022) | 2026-12-21 | ADR-0033 |
| Angular client generator and where the client lives | `openapi-generator` (`typescript-angular`), for its maturity; generated into the workspace library `frontend/libs/api-client`, one entry point per document; decided in stage 0 together with the frontend structure | 2026-12-14 | ADR-0019 |
| Can .NET 10 emit OpenAPI as YAML at build time? | No: the build-time tool writes JSON only; `scada/openapi/ScadaLab.Scada_telemetry.json` | 2026-12-14 | ADR-0015, Deviations |
| UI language | English | 2026-12-12 | Concept, NFR-09 |
| Quality rules and reason code | `CommLossAfter` 3 s, exception → `Bad` at once, NaN → `Bad`, `QualityReason`, heartbeat threshold 3 | 2026-12-13 | ADR-0002 |
| float32 word order | Per point binding, `WordOrder: HighWordFirst \| LowWordFirst`; the simulator uses `HighWordFirst` (ABCD) | 2026-12-13 | ADR-0001 |
| Who writes the code and how understanding is checked | Claude writes code and gives every decision with its reason and source; understanding is checked through scenarios (predict → run → explain), review questions optional, a journal | 2026-12-13 (was: review questions every step, 2026-12-12) | `AGENTS.md` rule 6, `docs/plan/process.md`, `docs/lab/scenarios.md` |
| Project scope | Not cut; the "showcase minimum" is a checkpoint | 2026-12-12 | Private notes |
| Debug access to Modbus in compose | `debug` network in the dev override + `dotnet run` | 2026-12-12 | ADR-0005 |
| Backend architecture | Modular monolith; Acquisition is a separate project with a compiler-enforced boundary | 2026-12-12 | ADR-0013 |
| Frontend architecture | Folder types by role (`core/layout/ui/pattern/feature`), domains in `core/`, sub-features, `eslint-plugin-boundaries`, prefix `hmi-` | 2026-12-12 | ADR-0014, `docs/frontend-architecture.md` |
| Library wrappers | By meaning, not by component; `ui/` without domain types | 2026-12-12 | ADR-0007 (amended) |
| API contract | Code-first OpenAPI per module, document in the repository, Angular client generated per domain; no npm package; Zod only for hub messages (deviation 2026-12-14) | 2026-12-12 | ADR-0015 |
| Monorepo tooling | No Nx or Turborepo, native tools only; revisit with a second frontend app or slow CI | 2026-12-12 | ADR-0012 |
| Accessibility | WCAG 2.2 AA with HMI rules and a reflow exception for the diagram | 2026-12-13 | ADR-0016 |
| Documentation languages | English in the repository; Russian mirror with the same paths in gitignored `private/ru/` | 2026-12-13 | `AGENTS.md`, "Languages and the Russian mirror" |
| Project framing | An engineering lab with four research tracks: architecture, AI-assisted development, AI-assisted verification, domain learning | 2026-12-13 | ADR-0017 |
| Modbus library | FluentModbus: cancellation, honest timeouts, exception 02 through `RequestValidator`; reconnect is the adapter's job | 2026-12-13 | ADR-0003 |
