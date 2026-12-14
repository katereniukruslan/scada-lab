# Open questions

One list of everything unresolved. The "When" column shows whether a question blocks current work. A resolved question moves to "Resolved" with a link to the ADR or document.

## To decide soon

| Question | When | How we decide | Note |
| --- | --- | --- | --- |
| Order after stage 0: mimic diagram before reports? | End of stage 0 | Concept update | Proposal: diagram + Modbus inspector is the "showcase minimum"; Excel report → stage 5 |
| Commit scopes (`scada`, `simulator`, `frontend`, `docs`, `ci`) | Step 0 | A line in `CLAUDE.md` | |

## Stage 0 plan

| Question | When | How we decide |
| --- | --- | --- |

## Waiting for their stage

| Question | When |
| --- | --- |
| Project name | Before the repository goes public |
| License: MIT for code (GPL if we use lib60870/libiec61850); documentation MIT or CC BY 4.0. Without a LICENSE file, "all rights reserved" applies | Before the repository goes public; revisit at stage 3 |
| UI kit: Siemens iX or Angular Material / PrimeNG | After stage 0 |
| IEC 104: lib60870.NET (GPL) or our own parser (MIT) | Stage 3 |
| "Telecontrol unavailable" as a status separate from value quality | Stages 2–3 (`docs/research/ics-security/`) |
| Where to host the demo | After stage 0 (`docs/deployment.md`) |
| Does the European Accessibility Act apply to industrial B2B software (SCADA)? | Research, no deadline (ADR-0016) |
| Angular client generator from OpenAPI (`ng-openapi-gen`, `@hey-api/openapi-ts`, `orval`), `api:generate`, CI check | Stage 1 (ADR-0015) |
| Can .NET 10 emit OpenAPI as YAML at build time? | Week 3 (ADR-0015) |
| Find a power-industry practitioner | Ongoing (`docs/questions-for-expert.md`) |
| SCADA server redundancy (hot standby) and how real SCADA systems separate data acquisition (FEP, gateways, edge) | Research after stage 0 (ADR-0013, "Consequences") |
| EU and PSE requirements for wind farms (NC RfG, IRiESP) | Before stage 3 (research) |
| Check the Operations features against 5–10 job postings | Private notes |
| LAB-09 session recording and replay: file format (a SQLite file is the first candidate: one file, SQL inside, ADR-0009), what exactly is recorded, how replay feeds the same screens without touching live data, size of a recording | Start of stage 1, before the History module (ADR needed) |
| Acquisition port for a protocol that reports by itself: `IDeviceReader` is built around polling (`ReadAsync` on a period). IEC 104 sends spontaneous changes plus general interrogation — extend the port to a stream of `ReadOutcome` events, or add a second port? Check against IEC 60870-5-104 before deciding (ADR-0013, "Inside Acquisition") | Start of stage 3, before the IEC 104 adapter (ADR needed) |
| Each protocol validates its own settings: the Modbus checks (host, port, Unit ID, tags) still live in `Configuration/AcquisitionOptionsValidator`; move them to `Modbus/ModbusOptionsValidator` so an adapter owns both its settings and their checks | Together with the IEC 104 adapter, stage 3 |
| Simulator control interface for Lab fault injection. **Decided direction (2026-12-14):** a separate control interface of the simulator, not a path through Acquisition — a fault happens in the field and the SCADA detects it (LAB-05). Open: transport (HTTP is the first candidate); who calls it — the browser through a SCADA Lab endpoint (rule 8) or a separate lab tool; which compose network it lives on, so it is never reachable from `field`; which faults switch at runtime (the startup switch `Simulator:Faults:FreezeAfter` exists) | Start of stage 1, before LAB-05 (ADR needed) |
| An unreachable device costs a full connect timeout on every poll (`Connect` in FluentModbus is synchronous). Poll it less often after repeated failures — a circuit breaker: open after N failures in a row, one probe after a cooldown. Only `NoAnswer` counts as a failure; an exception response (`Exception(code)`) says nothing about the link and counts as neither. While open, reads return `CommFailed` without a request, so the data quality rules (Bad after `CommLossAfter`) keep working unchanged. To verify: how industrial drivers handle it (possibly called auto-demotion in some products), before choosing the thresholds | Stage 1, with 8 turbines |
| Module = project for every SCADA module (ADR-0013 leaves it open: "separate project, or folder plus architecture test"). Recommendation: a separate project for each — the compiler keeps `internal` and forbids cycles between modules, and `PrivateAssets` hides each module's library (History's database package like FluentModbus in Acquisition). No shared `Contracts` project: a module's contract lives in the module | Start of stage 1, before the first new module; record in ADR-0013 under Deviations |

## Resolved

| Question | Decision | Date | Where |
| --- | --- | --- | --- |
| UI language | English | 2026-12-12 | Concept, NFR-09 |
| Quality rules and reason code | `CommLossAfter` 3 s, exception → `Bad` at once, NaN → `Bad`, `QualityReason`, heartbeat threshold 3 | 2026-12-13 | ADR-0002 |
| float32 word order | Per point binding, `WordOrder: HighWordFirst \| LowWordFirst`; the simulator uses `HighWordFirst` (ABCD) | 2026-12-13 | ADR-0001 |
| Who writes the code and how understanding is checked | Claude writes code and gives every decision with its reason and source; understanding is checked through scenarios (predict → run → explain), review questions optional, a journal | 2026-12-13 (was: review questions every step, 2026-12-12) | `CLAUDE.md` rule 6, `docs/plan/process.md`, `docs/lab/scenarios.md` |
| Project scope | Not cut; the "showcase minimum" is a checkpoint | 2026-12-12 | Private notes |
| Debug access to Modbus in compose | `debug` network in the dev override + `dotnet run` | 2026-12-12 | ADR-0005 |
| Backend architecture | Modular monolith; Acquisition is a separate project with a compiler-enforced boundary | 2026-12-12 | ADR-0013 |
| Frontend architecture | Folder types by role (`core/layout/ui/pattern/feature`), domains in `core/`, sub-features, `eslint-plugin-boundaries`, prefix `hmi-` | 2026-12-12 | ADR-0014, `docs/frontend-architecture.md` |
| Library wrappers | By meaning, not by component; `ui/` without domain types | 2026-12-12 | ADR-0007 (amended) |
| API contract | Code-first OpenAPI per module, document in the repository, Angular client generated per domain; no Zod, no npm package | 2026-12-12 | ADR-0015 |
| Monorepo tooling | No Nx or Turborepo, native tools only; revisit with a second frontend app or slow CI | 2026-12-12 | ADR-0012 |
| Accessibility | WCAG 2.2 AA with HMI rules and a reflow exception for the diagram | 2026-12-13 | ADR-0016 |
| Documentation languages | English in the repository; Russian mirror with the same paths in gitignored `private/ru/` | 2026-12-13 | `CLAUDE.md`, "Languages and the Russian mirror" |
| Project framing | An engineering lab with four research tracks: architecture, AI-assisted development, AI-assisted verification, domain learning | 2026-12-13 | ADR-0017 |
| Modbus library | FluentModbus: cancellation, honest timeouts, exception 02 through `RequestValidator`; reconnect is the adapter's job | 2026-12-13 | ADR-0003 |
