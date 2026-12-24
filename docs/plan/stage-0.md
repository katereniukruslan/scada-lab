# Stage 0 — walking skeleton: work plan

Acceptance criteria are in `docs/concept/01-concept.md`, section "Stage 0. Walking skeleton". This file breaks them into steps. The pace is a guideline: 4 weeks at 8–10 hours a week; with less time we stretch the schedule rather than cut fault tolerance — it is the core of this stage.

Alongside the code: modules 1–3 of `docs/concept/03-domain-learning-plan.md` (power system, wind energy, Modbus) and the first round of material collection from `docs/concept/05-research-collection.md`.

## Step 0. Preparation (1–2 days)

- [x] Bring up the dev container per `docs/dev-environment.md`: on the Mac — OrbStack, VS Code + Dev Containers; everything else (.NET 10, Node 22, Angular CLI, mbpoll, tshark, Claude Code) is already in the container
- [x] Check the environment: `dotnet --version`, `node --version`, `ng version`, `mbpoll -V`, `docker ps`, `claude`
- [x] Optional on the Mac: Wireshark (works through forwarded ports); Modbus client — `mbpoll` in the container
- [x] `git init`, first commit with documentation and `.devcontainer/`
- [x] Create `global.json` (SDK 10.0) and `Directory.Build.props` (nullable, implicit usings)
- [x] Create the solution: `dotnet new sln -n ScadaLab --format slnx`
- License deferred: the repository is private; chosen before it goes public (`docs/open-questions.md`)
- [x] ADR-0012: monorepo without Nx/Turborepo
- [x] Working process: `docs/plan/process.md`, `docs/open-questions.md`, `docs/journal/`, `docs/questions-for-expert.md`
- [x] Documentation languages: English in the repository, Russian mirror in `private/ru/` (`AGENTS.md`)

## Week 1. Simulator of one turbine

Goal: a real Modbus TCP server that a third-party client reads exactly as the log shows.

- [x] Review: read the Modbus Application Protocol (functions 03/06/16, holding registers, exceptions) — notes in `docs/research/modbus/notes.md`
- [x] Choose the library (FluentModbus or NModbus) → ADR `0003-modbus-library.md`: FluentModbus
- [x] Repeat the `PrivateAssets` check with the real Modbus NuGet package and record the working value in ADR-0013
- [x] `simulator/ScadaLab.Simulator`: Worker Service (`dotnet new worker`)
- [x] Model: a 3,600 kW turbine, wind as an Ornstein–Uhlenbeck process, power curve (cut-in 3, rated 12, cut-out 25 m/s) — can be ported from an earlier learning project
- [x] Recalculate once a second and write registers per `docs/modbus-map.md`: power as float32 in HR 0–1, heartbeat in HR 9
- [x] Log: power value and heartbeat once a second
- [x] Check: `mbpoll` reads the same values (difference ≤ 0.1 kW)
- [ ] Capture the exchange in Wireshark (`docs/research/modbus/captures/`), dissect one request and response
- [x] Unit test for the power curve
- [x] Scenarios S-01 (log and `mbpoll` part), S-04 and S-06 (`mbpoll` part) and S-05 run by hand (`docs/lab/scenarios.md`); also S-02 on the device side — all through `scripts/scenarios.sh`

## Week 2. Data acquisition in the SCADA server

Goal: registers become a tag with quality and time; a simulator failure shows as Bad, not as zero.

- [x] `scada/ScadaLab.Scada`: ASP.NET Core host (`dotnet new web`) and `scada/ScadaLab.Acquisition`: acquisition module (`dotnet new classlib`), `internal` by default, `InternalsVisibleTo` for tests (ADR-0013)
- [x] `TagValue` model (name, value, unit, quality, source time, received time) — per the ubiquitous language
- [x] Tag configuration in `appsettings.json` through Options: address, type, word order, unit; poll period
- [x] Decoder "two registers → float32" for both word orders + unit tests on reference values
- [x] Polling `BackgroundService` once a second with `TimeProvider`
- [x] Quality rules + unit tests: timeout/disconnect → Bad within ≤ 5 s; heartbeat unchanged for 3 polls → Uncertain; recovery → Good; heartbeat 65535 → 0 counts as a change (ADR-0002)
- [x] Simulator: extract the tick into a pure function (state + wind → next state), tested without a timer; `TurbineWorker` keeps only the timer, the sink and the log; `WindModel` separates the command (`Advance`) from the query (`CurrentMs`)
- [x] Automatic reconnect after a simulator restart without restarting the SCADA
- [x] Integration test: the SCADA receives a value from the simulator's real Modbus server
- [x] ADR `0001-modbus-float-word-order.md` and `0002-tag-quality-model.md` (drafts are already in `docs/decisions/`)
- [ ] Scenarios S-02, S-03, S-04 and S-06 run against the SCADA log; S-03 needs a heartbeat freeze switch in the simulator

## Week 3. API and screen

Goal: the value on screen updates live, the connection to the server is visible.

- [x] `GET /api/v1/tags` — current values of all tags (contract predicted in `docs/lab/api-contract-predictions.md`; versioning — ADR-0018)
- [x] `GET /health` — 200 while the server process answers; nothing else. Outside `/api/v1` and outside the OpenAPI documents (ADR-0018). The source connection is visible as quality in `GET /api/v1/tags`; what "healthy" means for a SCADA is an open question for stage 1
- [x] OpenAPI (ADR-0015): Acquisition endpoints in a group tagged `Telemetry`, document `scada/openapi/ScadaLab.Scada_telemetry.json` generated at build time and committed (packages — with consent)
- [x] SignalR hub (strongly typed): broadcast every new value
- [x] Angular application (`prefix: hmi`, Vitest, indent 4): structure per ADR-0014 — `core/channels/`, `core/telemetry/`, `layout/`, `ui/value-display`, `feature/tags/`
- [x] Generated REST client (ADR-0019): library `frontend/libs/api-client`, `pnpm api:generate` with openapi-generator (package — with consent), `telemetry.api.ts` calls it
- [x] `TelemetryStream` behind an `InjectionToken`, SignalR implementation; `@microsoft/signalr` is imported only there
- [x] Page: tag table — name, value, unit, quality, time; server connection indicator
- [x] "Unreliable" shown explicitly (not zero, not empty)
- [ ] Reconnects to the server by itself: worked until 2026-12-23, open again since the retries were removed (ADR-0025; retry strategy in `docs/open-questions.md`)
- [ ] Accessibility (ADR-0016): connection indicator and "unreliable" announced through `aria-live` (changes of state only, not every value); tag table usable by keyboard; contrast of `--hmi-*` tokens checked; manual keyboard and VoiceOver pass
- [ ] First harness: `ui/value-display` + `*.harness.ts` (`@angular/cdk` — with consent); the "unreliable" test goes through the harness, not the DOM
- [x] Nx step 1 (ADR-0020): `nx init`, analytics and Nx Cloud off; `pnpm lint/test/build` green through Nx
- [x] Nx step 2: app to `apps/hmi`, API client to `libs/api-client`
- [x] Nx step 3a–3b: layers with minimal code (`core/channels`, `ui` value-display, `pattern/live-value`, `layout` shell, lazy `feature/tags`), library specs in `pnpm test`, one ESLint config
- [x] ADR-0021: the layers are folders of `apps/hmi`; the telemetry model is the pure library `libs/domain/telemetry`
- [x] Nx step 3c: tag rules and `bannedExternalImports` for `type:domain` (ADR-0021) + `no-restricted-imports` per app folder (ADR-0007, ADR-0014); check — a forbidden import breaks `pnpm lint`
- [x] **Exception to the stage scope** (ADR-0022): UI kit Siemens iX behind `libs/ui-kit`, shell on `ix-application` with the light theme
- [x] Kit replaced (ADR-0033, supersedes ADR-0022): Angular Aria for behaviour, our own egui-style CSS kit in `apps/hmi/src/styles`, two themes, three densities, IBM Plex, Lab → Gallery
- [x] Tag table with data: `GET /api/v1/tags` through the generated client, `TagStore`, `feature/tags` with `hmi-live-value` (snapshot only: new values on reload)
- [x] Shell layout (ADR-0023): header with plant name and UTC clock, menu by category (Diagnostics → Tags), `hmi-page-header`, Reason column
- [x] Dev proxy config (`/api`, `/hubs` → SCADA, `ws: true`)
- [ ] Scenarios S-01 and S-02 run end to end, up to the screen
- [ ] **Moved from stage 1** (developer's decision, 2026-12-22): the SCADA reads the demo farm `demo-8` (8 turbines on localhost:5020–5027) — configuration only, `appsettings.Farm.json` with the launch profile `farm`; the default start stays on one turbine. Then the Overview screen has one tile per turbine
- [ ] **Moved from stage 7** (developer's decision, 2026-12-22, ADR-0034): the turbine operator gateway — research `opc-ua` → gateway process (Modbus to the turbines, OPC UA server upward, quality per turbine) → OPC UA adapter in the SCADA → the field: gateway node, two zones, firewall, scenarios and captures. Done 2026-12-22: research, gateway (steps 1a, 1b), SCADA adapter with the `farm` profile on the gateway (step 2a). Next: integration test (2b), frozen heartbeat behind the gateway (1c), the field
- [ ] **Moved from stage 2** (developer's decision, 2026-12-23): the first mimic diagram, the wind farm (`/farm-diagram`, ADR-0008) — two strings of four turbines, busbar, transformer, grid; live power and quality per turbine, the sum of the reliable ones. Hard-coded layout, no breakers until the SCADA has switch positions. Then the Lab screen `/lab/faults` (LAB-05, moved from stage 1): disconnect a turbine or call a storm through the Lab service (ADR-0035). Then the diagram engine `libs/mimic` (ADR-0036, five steps; done: graph, layout, the SVG component with a switch ring in the Gallery, the wind farm on it, selection on `/lab/faults`, 2026-12-23). `/farm-diagram` is removed again the same day: the Overview shows the turbines by feeder with an analog indicator, the diagram stays on `/lab/faults`
- [ ] **Moved from stage 1** (developer's decision, 2026-12-15): Overview screen (OPS-01, ISA-101 level 1) — one tile per device from the tags the SCADA reports, active power with its quality, the reason in words for a deviation; menu built from the route config (category Operations), the start screen. No plant total, wind or mode yet: they need tags the SCADA does not collect
- [ ] **Moved from stage 1** (developer's decision, 2026-12-19): a turbine simulator that scales to ~100 turbines, one turbine per process (ADR-0029), with behaviour as close to a real turbine as sources allow. Steps: research (signals, modes, public SCADA datasets; first pass done 2026-12-19: `docs/research/wind-turbine/`) → many turbine processes with a launcher and turbine types, power from the IEA reference table (ADR-0030) → farm wind → operating modes → rotor, pitch, temperatures → individuality and faults. Week 4 waits
  - [ ] The field in Containerlab (ADR-0031, developer's decision 2026-12-20): simulator image and its delivery to `plant` (done 2026-12-20) → the field topology (`plant/field/`, was E4; one ring per string, profiles 4/8/20 done 2026-12-20, the rest listed in `plant/README.md`, "To do") and the `field` CLI with power and cable faults (done 2026-12-20: also `topo`, explanations, journal; scenarios S-10…S-15) → the simulator's service port (freeze, wind; done 2026-12-20, ADR-0032) → the SCADA as a lab node → turbine faults after the research

## Week 4. Docker, CI, documentation

Goal: `docker compose up` on a clean machine → within ≤ 2 minutes a live value at `http://localhost:8080`.

- [ ] Dockerfiles for the simulator (done 2026-12-20, ADR-0031), SCADA and web (nginx serves Angular and proxies `/api`, `/hubs`)
- [ ] `compose.yaml`: networks `field` (internal) and `app`, only web:8080 published; `compose.override.yaml`: the simulator also joins the `debug` network with `127.0.0.1:5020:502` for debugging (an internal network does not publish ports — ADR-0005)
- [ ] Security headers in nginx (`docs/research/ics-security/notes.md`, 3a): `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; experiment: a strict CSP with Angular's component styles (does it need `style-src 'unsafe-inline'`?); `docker compose exec web nc -zv simulator 502` fails
- [ ] Live failure check (scenario S-02 in compose): `docker compose stop simulator` → Bad ≤ 5 s; `start` → Good ≤ 5 s; restart scada → UI shows "no connection" and reconnects by itself
- [ ] GitHub Actions: build .NET and Angular, tests; contract drift check (`pnpm api:generate`, `git diff --exit-code`, ADR-0019); badge in the README
- [ ] README: two sentences about the project, the start command, the skeleton diagram, a screenshot
- [ ] 30–60 s video: stop the simulator → Bad → start it → recovered
- [ ] Release tag `v0.1`

## After stage 0

Candidates for the next step (decide after the skeleton):

1. Stage 1 per the concept: 8 turbines, a meter, SQLite, dashboard, Modbus inspector.
2. A simple mimic diagram (busbar → breaker → turbine) from hard-coded JSON — see `docs/frontend-architecture.md`.
3. A "System status" screen (adapter connections, last poll time) — a takeaway from the Ignition review.
