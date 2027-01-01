# Architecture decision records

**Read first:** 0002 (data quality), 0005 (network isolation), 0006 (live data), 0013 (backend modules), 0034 (gateway and OPC UA), 0041 (frontend). The rest when a task touches them.

**When to write one:** the decision is expensive to reverse, or other modules, processes or clients must follow it, or a sensible reader would ask why not the obvious way. Otherwise the reason goes where the change is: a comment in the code or the commit message.

**How long:** at most about 400 words: the problem, the choice, why not the others, the price. No reports of checks: key numbers and sources stay, the rest is for the commit message. When a detail changes, correct the text and the date "last changed"; git keeps the old one. A different decision is a new ADR.

The long versions written before 2026-12-24: `git show 4b26e29:docs/decisions/<file>`.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Modbus float32 word order | Accepted |
| 0002 | Tag value and quality model | Accepted |
| 0003 | Modbus library: FluentModbus | Accepted |
| 0004 | Stack: C# / ASP.NET Core + Angular (now .NET 11) | Accepted |
| 0005 | Network isolation in docker compose | Accepted |
| 0006 | Live data: snapshot + sequence + deltas | Accepted |
| 0007 | Third-party UI libraries behind own wrappers (wrap by meaning) | Superseded by 0041 |
| 0008 | Own SVG mimic diagrams, ISA-101 style | Accepted (stage 2; amended by 0036) |
| 0009 | Storage: none → SQLite → TimescaleDB | Accepted |
| 0010 | BFF inside the SCADA server, cookie auth | Accepted (stage 2, with 0044) |
| 0011 | Development inside a dev container | Accepted |
| 0012 | Monorepo without Nx or Turborepo | Superseded by 0041 |
| 0013 | Backend: modular monolith, compiler-enforced acquisition boundary | Accepted |
| 0014 | Frontend architecture: typed folders, domains in core, enforced boundaries | Superseded by 0041 |
| 0015 | API contract: code-first OpenAPI per module, generated Angular client | Accepted (amended by 0019) |
| 0016 | Accessibility: WCAG 2.2 AA with HMI-specific rules | Accepted |
| 0017 | Project as an engineering lab: four research tracks | Accepted |
| 0018 | API versioning: fixed /api/v1, semver per module document, changelog | Accepted |
| 0019 | Angular API client: openapi-generator, built as a workspace library | Accepted |
| 0020 | Nx for the frontend: the ADR-0014 architecture as tagged libraries | Superseded by 0041 |
| 0021 | Frontend: ADR-0014 folders inside the app, pure domain libraries in Nx | Superseded by 0041 |
| 0022 | UI kit: Siemens iX behind `libs/ui-kit`, narrow wrappers when a feature needs one | Superseded by 0033 |
| 0023 | HMI shell: header, navigation by category, screen header; the tag table is Diagnostics | Accepted |
| 0024 | Scenario engine: faults in the field, a runner outside the SCADA, checks through the public API | Proposed |
| 0025 | SCADA link timing: a lost or hung server is noticed within 10 s | Accepted |
| 0026 | State in core: NgRx SignalStore | Superseded by 0041 |
| 0027 | Frontend domain modules | Superseded by 0041 |
| 0028 | Frontend data flow and state ownership | Superseded by 0041 |
| 0029 | Simulator topology: one turbine per process, a farm of ~100 as many processes | Accepted |
| 0030 | Turbine model: power from an open reference table, restart hysteresis, turbine types in configuration | Accepted |
| 0031 | The field in Containerlab: turbines as lab nodes, physical faults as network and power actions, a `field` CLI | Accepted |
| 0032 | Simulator service port: a loopback HTTP API for controller faults, a `ctl` client in the same binary | Accepted |
| 0033 | Angular Aria and our own egui-style kit inside the app, instead of Siemens iX | Accepted |
| 0034 | Turbines reach the plant SCADA through a turbine operator gateway over OPC UA | Accepted |
| 0035 | Lab service: faults from the UI through a process outside the SCADA | Accepted |
| 0036 | Diagram engine: graph, layout and SVG in one library | Accepted |
| 0037 | Stable layout: the parent gives the places, the child fills its own | Accepted |
| 0038 | Live data at scale: every stage carries only what is needed | Accepted |
| 0039 | Plant structure: the server says what the plant consists of | Accepted |
| 0040 | Expected power: the server calculates it, the result travels as tags | Accepted |
| 0041 | Frontend architecture: layers, domains, state, libraries | Accepted |
| 0042 | History: every change with its own time, a gap where nobody was collecting | Accepted |
| 0043 | Alarms: a state on the server that survives a restart | Accepted |
| 0044 | RBAC: endpoints ask for a permission, the server decides | Accepted |
| 0045 | [Frontend behaviour and type modelling](0045-frontend-behaviour.md) | Accepted |

New decision: copy `0000-template.md` or use the `/adr` command in Claude Code.
