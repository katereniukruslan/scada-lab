# Shared project instructions for Codex and Claude Code

## Who works here

- An experienced Angular developer builds the project to learn C#/.NET and the energy and SCADA domain; both are new. The project is a learning lab and a portfolio piece.


### How to work with me (important)

1. **Learning mode.** Explain C#/.NET through analogies with TypeScript and Angular (DI, async/await, generics, LINQ ≈ array methods and RxJS, `IOptions<T>` ≈ an InjectionToken with config, etc.). Explain a new concept briefly before the code.
2. **Small steps.** Do not generate the whole project at once. One step: plan → a small piece of code → a command for me to run and check → next step. I understand the decisions (they are recorded in ADRs) and see the behaviour in scenarios; explaining every line is not required.
3. **Plan first.** Before a notable change, describe briefly what and why, and wait for "ok" when the decision is not obvious or touches architecture.
4. **Never invent domain facts.** Protocols and energy are an area where it is easy to be confidently wrong. If unsure (ASDU types, Modbus word order, equipment behaviour), say so, cite a source or suggest checking with Wireshark and a third-party client. Material is collected in `docs/research/`.
5. **Talk to me in Russian.** Code, comments, commits, repository documentation and UI text are in English (see "Conventions" and "Languages").
6. **The agent proposes, explains and cites; I learn through scenarios.** The agent writes the code in small pieces. For every decision the agent gives a recommendation, the reason and a source (documentation, a spec section or our own experiment); I approve or ask. A step that adds behaviour ends with a scenario I run myself (predict → run → explain, `docs/lab/scenarios.md`); "what and why" questions are optional, only for concepts that matter later. Step cycle: `docs/plan/process.md`.

## Hard rules

They hold without exception until I lift one for a specific case. Some are backed by denials in `.claude/settings.json`, but the rule holds where a denial does not fire.

- **Commit, push, merge, rebase, tag, creating or switching a branch — only when I explicitly ask, this time.** Approval for one commit does not approve the next. Finished work stays in the working tree: report what was done and suggest a commit message.
- **Never destroy uncommitted work:** `git reset --hard`, `git checkout -- <path>`, `git restore`, `git stash`, `git clean` — only if I explicitly asked to throw changes away, and first name what will be lost. Fix a bad edit with a new edit, not by reverting the file.
- **Dependencies only with consent.** Before adding a NuGet or npm package (or a tool in the dev container), name it, its license and why it is needed. `pnpm install --frozen-lockfile` and restoring already recorded dependencies are fine.
- **Never hand-edit generated files:** `scada/openapi/`, `lab/openapi/`, `frontend/libs/api/generated/` (ADR-0015, ADR-0019), lock files. Change the source, then run the generator.
- **Two conflicting instructions mean one of them is a bug.** Name both and ask; do not choose silently. If a rule was broken anyway, say which one and what it cost.
- **Do not truncate build and test output** with `head`/`tail`: save long output to a file in the scratchpad, check the exit code, read what matters.
- **Agent memory is for external context only** (people, environment, external systems). A rule about code, process or documentation goes into the repository (this file, an ADR, `docs/`), not into memory: there everyone sees it and it is in git history.
- **Personal material stays in `private/`** (gitignored): the Russian texts, the journal, job search. Never move it into tracked files, and keep personal details (name, location, background, job search) out of tracked files.

## Languages

| Where | Language | Rule |
| --- | --- | --- |
| Repository (tracked) | **English** | The canonical version of every document |
| `private/ru/` (gitignored) | **Russian** | Only the concept and the glossary (`docs/concept/`), domain knowledge (`docs/research/`, `docs/questions-for-expert.md`, the learning plan) and the journal, at the same relative paths |
| Chat | Russian | Explanations stay in Russian |

- **When you change one of those documents, update its Russian version in the same step.** Everything else is in English only: no Russian copy of ADRs, plans, scenarios, commands or instructions. The English version wins if the two disagree. Some domain notes exist only in Russian.
- **Terminology in Russian texts stays in English** (tag, `TagValue`, data quality, holding register, bay, interlock, select before operate…): Russian sentences around English terms, the same words as in code and in the industry. A Russian equivalent may follow in parentheses at the first mention when it helps (telemetry (ТИ)).
- Personal-only files (journal entries, personal notes) exist only under `private/`, in Russian.
- Where documents still carry Russia-specific references (SO UPS, GOST, Federal Law 187-FZ), the English version uses the EU/Polish context instead (PSE, ENTSO-E, NIS2, IEC 62443).

## The project

**A learning lab for industrial automation in energy**, built like a real product. One system, two layers:

- **Operations** — SCADA for monitoring and control of a renewable plant: dashboard, single-line diagram, alarms, trends, reports.
- **Lab** — a transparent layer over the same product: protocol inspectors, scenarios, fault injection. The tag table is Diagnostics, part of the product (ADR-0023).

Modelled plant: a wind farm of 8 turbines (4 × 3.6 MW + 4 × 4.2 MW = 31.2 MW) + a 110/35 kV substation, later PV and storage. Data comes from a **virtual plant over real industrial protocols** (Modbus TCP, then IEC 60870-5-104, later OPC UA, MQTT/Sparkplug B, IEC 61850). The SCADA does not know its source is a simulator.

**Clarification to the concept document:** the lab is first of all for its developer (learning the domain + portfolio). A learning resource for the community is a possible continuation, not a goal of the first stages. Market: EU/Poland.

### What to read before a task

| Task | Read |
| --- | --- |
| Find the right document | `docs/README.md` (map: what is kept current, what is history) |
| See how all parts connect: processes, protocols, failures, open research | `docs/system-overview.md` |
| Run, build or check what exists | `COMMANDS.md` (commands with expected results, troubleshooting) |
| Start a step, pick the next one | `docs/plan/stage-0.md`, `docs/plan/process.md` (step cycle), command `/next-step` |
| Check whether a stage is done | `docs/concept/01-concept.md`, the stage section — acceptance criteria, the source of truth |
| Name a class, type, event, endpoint | `docs/concept/02-ubiquitous-language.md` (glossary, trap words) |
| Backend code: module, boundary, dependency | ADR-0013, "Architecture rules" below |
| Any frontend task | Read [frontend/AGENTS.md](frontend/AGENTS.md) before editing, including when working from the repository root. |
| Endpoint or DTO | ADR-0015 (contract), ADR-0019 (Angular client), ADR-0018 (versioning, changelog), ADR-0006 (snapshot + deltas) |
| Modbus: registers, types, word order | `docs/modbus-map.md`, ADR-0001, `docs/research/modbus/` |
| Data quality, timeouts | ADR-0002, architecture rules 2 and 7 |
| Docker, networks, ports | ADR-0005, `docs/dev-environment.md` |
| The field in Containerlab: turbine nodes, power and cable faults, `field` CLI | ADR-0031, `plant/README.md` |
| Security, roles, realtime, BFF | ADR-0010, ADR-0044, ADR-0038, ADR-0005 |
| A rule that must always hold: quality, live data, alarms, access, commands | `docs/invariants.md`; name its number in the code and the test |
| A protocol or energy fact | `docs/research/`; nothing found — say so and suggest a check |
| A new decision or question | `docs/decisions/` (command `/adr`), `docs/open-questions.md` |
| Verifying a step, logging an observation or AI finding, stage review | ADR-0017, `docs/lab/`, `docs/plan/process.md` (step 3a) |
| A scenario: learning by causing a situation and watching it | `docs/lab/scenarios.md`, concept LAB-04/LAB-05 |
| Journal entry, question for a practitioner | `private/ru/docs/journal/`, `docs/questions-for-expert.md` |

## Current stage: 0 — walking skeleton

One thin thread through all layers: **one turbine in the simulator → Modbus TCP → the SCADA server collects a tag with quality and time → SignalR → Angular shows the value live**. Everything starts with `docker compose up`.

- Acceptance criteria — `docs/concept/01-concept.md`, section "Stage 0. Walking skeleton". This is the source of truth.
- Weekly plan — `docs/plan/stage-0.md`.
- **Not in stage 0:** database and history, authentication, protocol inspector, mimic diagram, UI design beyond the kit and the shell (exceptions: ADR-0022, replaced by ADR-0033; the Overview screen and the SCADA reading the demo farm of 8 turbines, both moved from stage 1; the turbine operator gateway over OPC UA, moved from stage 7, ADR-0034; the wind farm diagram, moved from stage 2, ADR-0008 — `docs/plan/stage-0.md`), IEC 104.

## Stack

- **.NET 11 (STS, supported until November 2028), C# 15** (from .NET 10 on 2026-12-22, ADR-0004: the OPC UA library needs it). ASP.NET Core, SignalR (strongly typed hub), `BackgroundService`, Options pattern, `TimeProvider` (testable time), ProblemDetails.
- **Modbus:** FluentModbus 5.3.2 (MIT), ADR-0003.
- **Tests:** xUnit; an integration test against the simulator's real Modbus server.
- **Environment:** dev container (`.devcontainer/`, see `docs/dev-environment.md`) — everything runs inside it; the host Docker (OrbStack) through docker-outside-of-docker; on the Mac only VS Code, OrbStack and GUI tools. CI — GitHub Actions.
- Later: SQLite (stage 1) → PostgreSQL + TimescaleDB (stage 5); lib60870.NET or our own IEC 104 parser (open question, depends on the license).

## Repository layout (target)

```
simulator/ScadaLab.Simulator/      console service: turbine model + Modbus TCP server
gateway/ScadaLab.TurbineGateway/   turbine operator gateway: OPC UA server for the plant SCADA (ADR-0034)
lab/ScadaLab.Lab/                  Lab service: faults in the simulator from the Lab screens, development only (ADR-0035)
scada/ScadaLab.Scada/              ASP.NET Core host: wires modules, REST, SignalR
scada/ScadaLab.Acquisition/        acquisition module: public contracts, internal Modbus and OPC UA adapters (ADR-0013)
scada/ScadaLab.PlantStructure/     what the plant consists of, in CIM terms: substation, feeders, turbines (ADR-0039)
scada/ScadaLab.Operations/         what the values mean: expected power as calculated tags (ADR-0040), alarms and their log (ADR-0043)
scada/ScadaLab.History/            what the values were: every change in a SQLite file (ADR-0042)
scada/ScadaLab.Access/             who may do what: users, roles, permissions (ADR-0044)
tests/ScadaLab.Access.Tests/       unit tests against a real SQLite file
tests/ScadaLab.Simulator.Tests/    unit tests of the plant model (power curve, wind)
tests/ScadaLab.Acquisition.Tests/  unit tests (register decoding, quality rules)
tests/ScadaLab.PlantStructure.Tests/ unit tests, and the structure against the tags in the shipped settings
tests/ScadaLab.Operations.Tests/   unit tests of the expected power and alarm rules
tests/ScadaLab.History.Tests/      unit tests against a real SQLite file
tests/ScadaLab.IntegrationTests/   SCADA ↔ the simulator's real Modbus server
tests/ScadaLab.TurbineGateway.Tests/ unit tests of the gateway
frontend/                          Angular application
plant/                             the physical world in the isolated machine `plant` (Containerlab, ADR-0031): field/ is the wind farm
                                   field and its `field` CLI, network-lab/ the learning experiments E1–E3
docs/                              concept, plans, ADRs, research
.devcontainer/                     development environment (VS Code Dev Containers)
compose.yaml                       the demo farm, all services and networks; compose.debug.yaml adds Modbus access from the host
ScadaLab.slnx                      solution
COMMANDS.md                        how to build, run and check what exists
scripts/                           helper scripts: dev.sh opens one Zellij window, every process in its own pane (layout dev-layout.kdl;
                                   `dev.sh farm`: the demo farm through the turbine gateway, farm-layout.kdl; `--no-web`: without the Angular dev server;
                                   `dev.sh stop`: stops everything);
                                   scenarios.sh runs the lab scenarios;
                                   scenarios/ holds lib.sh (shared) and one file per side (device.sh, scada.sh);
                                   farm.sh starts a wind farm, one simulator process per turbine of a farm list (simulator/farms/*.yaml);
                                   sim-image.sh builds the simulator image and exports it for the plant (ADR-0031);
                                   sim talks to running simulator turbines through their service ports: ls, status, freeze, watch (ADR-0032);
                                   hub-watch.mjs prints the SignalR hub messages (Node, no packages);
                                   history.mjs prints what the history knows about one tag;
                                   alarms.mjs prints the log of alarms;
                                   api.sh calls the REST API as a logged-in user;
                                   users.sh adds, lists and disables users and prints the audit log;
                                   check-invariants.mjs checks that every rule of docs/invariants.md has a test;
                                   kiosk.sh opens the HMI in Chrome kiosk mode on the Mac;
                                   debug-chrome.sh opens it with a debugging port for the Chrome DevTools MCP server
private/                           gitignored: Russian texts, journal, personal notes, archive
```

Existing projects: `simulator/ScadaLab.Simulator`, `gateway/ScadaLab.TurbineGateway`, `lab/ScadaLab.Lab`, `scada/ScadaLab.Scada`, `scada/ScadaLab.Acquisition`, `scada/ScadaLab.PlantStructure`, `scada/ScadaLab.Operations`, `scada/ScadaLab.History`, `scada/ScadaLab.Access` and their test projects. `frontend/` holds the Angular application (pnpm, ADR-0012).

## Architecture rules

1. **Protocol knowledge lives only in adapters** (anti-corruption layer). The compiler enforces the boundary: Acquisition is a separate project, `internal` by default, the protocol library referenced with `PrivateAssets` (ADR-0013). The server is a modular monolith, modules = bounded contexts. Above the adapter everything works with `TagValue`: name, value, unit, quality (`Good`/`Uncertain`/`Bad`), source time, received time.
2. **Never replace missing data with zero.** Lost connection → quality `Bad`, the last value stays, marked unreliable. Frozen heartbeat → `Uncertain`.
3. **The simulator is a separate process** with its own Modbus server, like a real device, not a class inside the SCADA.
4. **Configuration, not code:** register address, data type, word order, poll period — in `appsettings.json` / Options.
5. **One subscription per tag:** ten browser tabs do not create ten device polls.
6. **Live data: snapshot + sequence + deltas** (ADR-0006). The client subscribes to SignalR (`/hubs/telemetry`), buffers deltas, requests a snapshot (`GET /api/v1/tags`), then applies the deltas whose `sequence` is greater than the snapshot's (like general interrogation in IEC 104). Only changes are published (report by exception). `sequence` numbers data changes; it is not a contract version (ADR-0018).
7. **Time through `TimeProvider`**, not `DateTime.Now` — otherwise timeout rules cannot be tested.
8. **The browser never talks to equipment.** All commands (from stage 2) go through the SCADA server with role and interlock checks.
9. **Network isolation in compose:** network `field` (`internal: true`) — simulators, turbine gateway and SCADA; network `app` — SCADA and web; only web is published. Modbus port 5020 is published only by `compose.debug.yaml`, only on `127.0.0.1` and through a separate `debug` network: an internal network does not publish ports (ADR-0005). Remember: published Docker ports bypass ufw.

## Conventions

- **Language:** code, identifiers, comments, commits, repository documentation and UI text — English. Russian only in `private/ru/` and in chat.
- **Names from the ubiquitous language** (`docs/concept/02-ubiquitous-language.md`): e.g. `TurbineMode` (not `TurbineStatus`), `Fault`, `Assignment` instead of `Task`, domain events `…Occurred`.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`), small and meaningful — the commit history is part of the portfolio. No AI attribution: no `Co-Authored-By` or "Generated with" lines.
- **ADR:** a decision that is expensive to reverse or that other modules must follow (when exactly: `docs/decisions/README.md`) is a file `docs/decisions/NNNN-title.md` from the template `0000-template.md`. Command `/adr`.
- **Short documents.** An ADR has at most about 400 words, another document about 2,000; exceptions and the reasons are in `docs/README.md`. Say it once, link to it elsewhere, leave reports of checks to the commit message.
- **Cite sources in code.** Code that implements a protocol or domain rule carries a short comment with its source: a spec section with the keys from `docs/research/<topic>/sources.md` (`// [APP 7] exception 02 for an address outside the map`), an ADR or a scenario id. The section is re-read when the code is written, not quoted from memory.
- **Contracts at boundaries.** Public methods state their preconditions in XML comments and check them at the start (guard clauses); postconditions and invariants are checked by tests. Exceptions are caught only at recovery points (e.g. the poll loop: mark `Bad`, recreate the client, retry), not throughout the code.
- **Name the design idea in the code.** Where a class or method follows a design principle, a short `Design:` note in its XML remarks names the principle and why it is used here (`Design: command–query separation — …`). Principles are named, books are not cited.
- **Tests are mandatory** for logic: register decoding, quality rules, later interlocks, alarms, frame parsing.
- **Model simplifications** go into the "Simplifications" section of the concept and into the README.

## Validating changes

What to run at the end of a step. Per the step cycle (`docs/plan/process.md`) I run them; the agent names the commands and the expected result.

| Changed | Run | Expected |
| --- | --- | --- |
| `*.cs`, `*.csproj`, `Directory.Build.props`, `global.json` | `dotnet build`, `dotnet test` | No warnings (nullable are errors), tests green |
| Register decoding, Modbus map | + `mbpoll` per `docs/modbus-map.md` | Value matches the test and the simulator model |
| Endpoint or DTO | `dotnet build`, review the diff of `scada/openapi/` and `lab/openapi/` | Only the expected contract changes (from week 3) |
| `compose.yaml`, Dockerfile | `docker compose config`, `docker compose up --build` | Services start, only web is published (from week 4) |
| `docs/**`, ADR | — | ADR index, `docs/open-questions.md`, the table above and, for the concept, the glossary and research, the Russian version updated in the same change |

## Commands

The full list with expected results and troubleshooting is `COMMANDS.md`; a step that adds a service or a command updates it. Short version:

```bash
dotnet build                      # build the solution
dotnet test                       # all tests
dotnet run --project simulator/ScadaLab.Simulator
dotnet run --project scada/ScadaLab.Scada
docker compose up --build         # the whole system
mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B localhost   # read one float from HR 40001–40002; -B = ABCD (high word first), without it mbpoll reads CDAB
```

## Open questions

One list with deadlines — `docs/open-questions.md`. New questions go there, not here.
