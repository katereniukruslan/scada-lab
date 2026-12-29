# Industrial automation lab for the energy sector — concept

Dec 8, 2026 · draft v0.1

## Idea and goals

The project is an open learning lab for industrial automation in the energy sector, built like a real product. It is one system with two layers:

- **Operations** — a SCADA system for monitoring and controlling a renewable plant: dashboard, single-line diagram, alarms, trends, reports. It looks and works the way industry job postings require.
- **Lab** — a transparent layer over the same product: protocol inspectors, lesson scenarios, explanations, fault injection. It shows what happens inside.

Data comes from a virtual plant over real industrial protocols. The product does not know the data is simulated: the simulator is just one of the sources and can be replaced by a real device.

**Goals:**

1. A portfolio project for industrial software development: finished, tidy, understandable.
2. Deep understanding of the domain: protocols, how a power facility works, SCADA principles.
3. An engineering lab: the architecture, the AI-assisted process, AI-assisted code verification and domain learning are treated as hypotheses and checked by experiment (ADR-0017). Learning value for others is a side effect: someone with no industry experience can work out how everything fits together.

**The project is successful if:**

- it starts with one command and shows a live plant within 5 minutes;
- an engineer understands what the project does and how it is built from a 2–3 minute demo;
- a learner completes a scenario and can explain in their own words what happened at the protocol level.

## Audiences

The project has two audiences, and each sees it differently.

| Audience | What they look for | What we give them |
| --- | --- | --- |
| Learner (developer, student, engineer moving into IT) | Understanding how industrial automation and the power sector work | Lesson scenarios, protocol inspectors, on-screen explanations, a glossary of telecontrol terms (status and measured points, commands, controlled station, control centre, protection) |
| Employer (team lead, recruiter, ICS engineer) | Proof that the developer understands the domain and can build a product | A live demo, a 30-second README, architecture decisions, tests, CI, a tidy commit history |

General rule: the product looks like a real system, and the learning material is switched on separately and does not get in the way of evaluating it.

## What we model

We model a renewable plant connected to the 110 kV grid through its own 110/35 kV substation. At first there is only a wind farm of 8 turbines; PV and storage are added later as new bays on the 35 kV busbar.

```mermaid
flowchart TB
  GRID["110 kV grid (power system)"] --- Q1["Q1 110 kV breaker"]
  Q1 --- T1["T1 110/35 kV transformer"]
  T1 --- Q2["Q2 35 kV incomer breaker"]
  Q2 --- BUS["35 kV busbar"]
  BUS --- Q3["Q3 wind farm feeder"]
  BUS --- Q4["Q4 spare: PV / storage (later)"]
  Q3 --- WP["Wind farm: WTG-01…WTG-08 (4 × 3.6 MW + 4 × 4.2 MW)"]
```

_A simplified diagram; in the original document this is an interactive widget. The roles of Q1–Q4 are to be refined when modelling the substation (stage 2)._

There is something to control: breakers Q1–Q4 with interlocks, wind farm power limitation on the dispatcher's command, later storage charge and discharge. The control centre receives telemetry and status signals and sends commands over IEC 104.

| What we model | Signals | Events and faults |
| --- | --- | --- |
| Turbines | Power, wind, speed, temperatures, mode | Fault, overheating, protective shutdown at wind above 25 m/s |
| Substation | Breaker and disconnector positions, currents, voltages | Short circuit on a line, overcurrent protection trip |
| Metering | Active energy per bay, half-hour intervals | Loss of communication with the meter |
| Dispatcher | Power limit setpoint, telecontrol commands | Loss of communication with the control centre |

Terms, contexts and their definitions are collected in the ubiquitous language (`02-ubiquitous-language.md`).

## Architecture

The architecture mirrors a real industrial system: four layers from data sources to the browser. Protocol knowledge lives only in the adapter layer; above it everything works with uniform tags (value, quality, timestamp).

```mermaid
flowchart LR
  subgraph F["1. Field level (network field, internal)"]
    SIM["Plant simulator<br/>Modbus TCP :502 · IEC 104 :2404"]
  end
  subgraph A["2. Adapters (anti-corruption layer)"]
    MB["Modbus adapter"]
    IEC["IEC 104 adapter (stage 3)"]
  end
  subgraph C["3. SCADA server (ASP.NET Core)"]
    TAGS["Tags: value + quality + time"]
    OPS["Alarms · commands · interlocks"]
    API["REST + SignalR (BFF)"]
  end
  subgraph B["4. Browser"]
    NG["Angular"]
  end
  SIM --> MB --> TAGS
  SIM --> IEC --> TAGS
  TAGS --> OPS --> API --> NG
  NG -- "commands" --> API
```

Because of this boundary, the simulator can be replaced by OpenPLC or a real meter through configuration, and a new protocol is a new adapter with no changes above it.

**Principles:**

- **The browser never talks to equipment directly.** A browser cannot do raw TCP, and for security every command goes through the SCADA server with role and interlock checks.
- **One subscription per tag.** Ten browser tabs do not create ten device polls.
- **Traffic recording for the inspectors** is built into the adapters and is on only in learning mode.
- **The simulator is a separate process** with its own Modbus and IEC 104 servers, like real equipment, not a class inside the SCADA.

## Protocols

The first vertical slice is built on Modbus TCP (the lower level) and IEC 60870-5-104 (the link to the dispatcher): this is how real renewable plants work. Other protocols are added as separate adapters without changing the core.

| Order | Protocol | Role in the model | .NET library | License |
| --- | --- | --- | --- | --- |
| 1 | Modbus TCP | Meters, inverters, turbine controllers | NModbus or FluentModbus | MIT |
| 2 | IEC 60870-5-104 | Telecontrol: plant (controlled station) → SCADA / dispatcher (control centre) | lib60870.NET or our own parser | GPLv3 / commercial |
| 3 | OPC UA | Turbine operator gateway → plant SCADA (stage 0, ADR-0034); later integrating the plant SCADA with other systems | OPC Foundation UA .NET Standard | MIT since 2025-12-04; dual GPL / RCL before (`docs/research/opc-ua/`) |
| 4 | IEC 61850 (MMS, GOOSE) | Substation automation, protection relays | libiec61850 (C# wrapper) | GPLv3 / commercial |
| 5 | MQTT + Sparkplug B | Cloud monitoring of renewables, IIoT | MQTTnet | MIT |

Library licenses must be rechecked before starting: the license of the whole project depends on the choice (see "Decisions and open questions").

## Features: the Operations layer

The Operations layer is what a plant operator or engineer sees. Each feature has a code that the acceptance criteria refer to.

| Code | Feature | Content | Stage |
| --- | --- | --- | --- |
| OPS-01 | Plant dashboard | Power, load factor, wind, turbine modes, energy for the day, live updates | 1 |
| OPS-02 | Single-line diagram | Busbars, breakers, disconnectors, transformer, lines; colour by voltage level; live switch positions | 2 |
| OPS-03 | Switching | Open/close command with a confirmation dialog, interlock check, "select → execute" | 2–3 |
| OPS-04 | Alarms | Log, priorities, acknowledgement, filters, ISA-18.2 states (active / acknowledged / cleared / shelved) | 1, 4 |
| OPS-05 | Sequence of events (SOE) | Events with millisecond timestamps: commands, protection trips, position changes | 4 |
| OPS-06 | Trends | Charts of any tag for any period, several tags on one chart, zoom | 1, 5 |
| OPS-07 | Reports | Energy by half-hour intervals, per day and month; turbine downtime; export to Excel and PDF | 1, 5 |
| OPS-08 | Dispatcher commands | Power output limitation, ramp rate, execution monitoring | 6 |
| OPS-09 | Roles and permissions | Viewer (view only), operator (acknowledgement, switching), engineer (configuration); user action log | 2 |
| OPS-10 | Configuration | Objects, tags and bindings to protocol addresses are set in a file or the UI, without code changes | 1, 5 |
| OPS-11 | Data reliability | Every value has a quality and a timestamp; on loss of communication values are marked unreliable, not replaced with zeros | 1 |

## Features: the Lab layer

The Lab layer is switched on by the "Learning mode" toggle and adds explanations and access to the internals on the same screens. When off, it is invisible and does not get in the way of evaluating the product. The tag table is not part of the Lab layer: it is ISA-101 level 4, Diagnostics, and stays visible; Lab adds its own views to it (ADR-0023).

| Code | Feature | Content | Stage |
| --- | --- | --- | --- |
| LAB-01 | Learning mode | A "What is happening here" panel on every screen; any value can show which frame or ASDU it came in, as a **value trace**: raw bytes → registers → decoded number → the data quality rule that set its quality. Lab only observes Acquisition, it never takes part in the poll loop | 1 |
| LAB-02 | Modbus inspector | Sending a request (function, address, quantity); the raw frame in hex dissected by field; float from two registers and byte order | 1 |
| LAB-03 | IEC 104 inspector | A stream of APDUs and ASDUs dissected: type (M\_ME\_NC\_1, M\_SP\_NA\_1, C\_SC\_NA\_1…), cause of transmission, object address; general interrogation; "select → execute" | 3 |
| LAB-04 | Lesson scenarios | Step-by-step scenarios with a goal, actions and "why" questions; completion marks. Cards in `docs/lab/scenarios.md` from stage 0, run by hand; in the UI from stage 1 | 0–4 |
| LAB-05 | Fault injection | Lost communication, stuck sensor, noise, short circuit on a line, storm (wind above 25 m/s), network delay. A fault happens in the field, never inside the SCADA: it is injected into the simulator through its own control interface, and the SCADA has to detect it as it would from a real device | 1, 4 |
| LAB-06 | Glossary | Terms with links between levels: measured point = M\_ME\_NC\_1 in IEC 104 = holding register in Modbus | 1 |
| LAB-07 | OPC UA browser | Node tree, attributes, subscriptions, method calls (a mini UaExpert in the browser) | 7 |
| LAB-08 | Mapping table | Which product tag is represented by which address in each protocol | 3 |
| LAB-09 | Session recording and replay | A run (tag values with quality and both timestamps, protocol frames, injected faults, operator actions) is recorded into one file and replayed on the same screens like a video, with pause and seek; a recording can be shared or compared with a reference run. A Wireshark capture for the whole SCADA, not for one protocol | 1–2 |

**First scenarios (draft):**

1. "Where the number on the dashboard comes from": from a Modbus register to the turbine card.
2. "Lost communication": what the operator sees, and why the value must not become zero.
3. "The dispatcher opens a line": select and execute in IEC 104, why two steps.
4. "Disconnector interlock": why it must not be opened under load.
5. "Storm": turbines shut down protectively, output drops, an alarm flood.

## Non-functional requirements

These requirements set industrial software apart from a toy project, so they are checked at every stage.

| Code | Area | Requirement |
| --- | --- | --- |
| NFR-01 | Start-up | `docker compose up` on a clean machine brings up the whole system; within 5 minutes the dashboard shows live data |
| NFR-02 | Reliability | Loss of communication with a source: values are marked unreliable within 10 s, automatic reconnect, subscriptions restored without a restart |
| NFR-03 | Reliability | Restarting any container loses no history and needs no manual action |
| NFR-04 | Performance | 1,000 tags updated once a second: the UI does not lag, source-to-screen latency is under 2 s |
| NFR-05 | Security | Control commands only for roles with permissions; every action is logged with the user and time |
| NFR-06 | Security | The public demo is view-only with safe scenarios; no secrets in the repository |
| NFR-07 | Code quality | Unit tests for logic (frame parsing, interlocks, protection, alarms); API integration tests; CI on every commit |
| NFR-08 | Documentation | A README with a screenshot or GIF and a diagram; architecture decisions in `docs/decisions/`; a "Model simplifications" section |
| NFR-09 | Language | Code, README, comments, UI and repository documentation in English. Decided 2026-12-12 for the UI (employers in the EU see it) and 2026-12-13 for documentation; the concept, the glossary and the domain notes also exist in Russian, outside the repository |
| NFR-10 | Demo | A 2–3 minute video and a public view-only environment |

The numbers in NFR-02 and NFR-04 are starting targets for a learning project; they should be refined once the first measurements exist.

## Stages and acceptance criteria

The project starts with a walking skeleton (stage 0) and continues through seven stages, each ending in a working version that can be shown. A stage is accepted when all its criteria and the general definition of done are met.

Domain learning runs alongside the stages, by a personal plan kept outside the repository.

### General definition of done for a stage

- [ ] `docker compose up` on a clean machine brings up everything built in the stage
- [ ] CI is green: build, unit and integration tests
- [ ] README updated: what is new, a screenshot
- [ ] The stage's key decisions are recorded in `docs/decisions/`
- [ ] The "Model simplifications" section is extended with the stage's simplifications
- [ ] A release tag is set (v0.1, v0.2…)

### Stage 0. Walking skeleton

Result: one thin thread through all layers — one turbine in the simulator serves its power over Modbus TCP, the SCADA server collects it into a tag with quality and timestamp, Angular shows the number live. Everything starts with one command. The goal of the stage is to prove the architecture, not to fill it with features.

**Not in this stage:** several turbines, database and history, authentication, protocol inspector, UI design.

**Repository and build**

- [ ] Folder structure `simulator/`, `scada/`, `frontend/`, `docs/`; a LICENSE file — before the repository goes public (private for now)
- [ ] The README describes the project in two sentences and contains the start command
- [ ] On a clean machine with only Docker installed, `docker compose up` brings up the demo farm (8 simulators, the turbine gateway, the SCADA, web); within 2 minutes a live value is visible at `http://localhost:8080`
- [ ] GitHub Actions builds .NET and Angular and runs the tests on every push; a status badge in the README

**Simulator (field level)**

- [ ] One turbine rated at 3,600 kW; power is recalculated once a second from the power curve and the wind model
- [ ] A Modbus TCP server inside the container on port 502, forwarded to 5020
- [ ] Power is in holding registers 0–1 (40001–40002) as float32; the word order is set and documented
- [ ] Register 9 (40010) is the heartbeat, incremented by 1 every second
- [ ] The register map is described in `docs/modbus-map.md`
- [ ] A third-party client (`mbpoll`) reads the same values the simulator writes to its log (difference no more than 0.1 kW)

**SCADA server**

- [ ] Polling once every 1 second; the period is set in `appsettings.json`
- [ ] A tag holds a name, value, unit, quality (Good / Uncertain / Bad), source time and received time
- [ ] A tag's register address, data type and word order are set by configuration; changing the address needs no code change
- [ ] Every new value is broadcast to clients over SignalR; `GET /api/v1/tags` returns the current values of all tags
- [ ] `GET /health` answers 200 while the server runs; the state of the source connection is the quality of the tags in `GET /api/v1/tags`

**Interface**

- [ ] One page: tag name, value with unit, last update time, quality indicator, server connection indicator
- [ ] The value updates without reloading the page; simulator-to-screen latency is under 2 seconds

**Failure and recovery**

- [ ] Stopping the simulator: within 5 seconds the tag gets quality Bad; the screen keeps the last value with an explicit "unreliable" mark, not zero
- [ ] Starting the simulator: within 5 seconds acquisition resumes by itself, quality is Good again, the SCADA is not restarted
- [ ] The heartbeat does not change for 3 polls in a row: the tag gets quality Uncertain ("stuck")
- [ ] Restarting the SCADA server: the UI shows "no connection to the server" and reconnects by itself once it is up

**Tests**

- [ ] Unit tests: two registers → float32 for both word orders on reference values
- [ ] Unit tests: quality rules (timeout → Bad, frozen heartbeat → Uncertain, recovery → Good)
- [ ] Integration test: the SCADA server receives a value from the simulator's real Modbus server

**Documentation**

- [ ] `docs/decisions/0001-modbus-float-word-order.md`: why this word order and how to configure it
- [ ] `docs/decisions/0002-tag-quality-model.md`: the tag model and quality rules
- [ ] README: the skeleton diagram and a screenshot of the page
- [ ] `docs/lab/scenarios.md`: scenarios S-01–S-06 can be run by hand from their cards, and each names the test that checks the same expectation

### Stage 1. Core, Modbus and dashboard

Result: the wind farm and a bay meter serve data over Modbus, the SCADA collects it and shows it on the dashboard. Features: OPS-01, 04 (basic), 06, 07 (day), 10 (file), 11; LAB-01, 02, 04 (scenarios 1–2), 05 (lost communication), 06.

- [ ] The plant model runs as a separate service and serves data only over Modbus TCP
- [ ] The register map is documented and matches the tag configuration
- [ ] Replacing the simulator with another Modbus source (e.g. OpenPLC) needs only a configuration change
- [ ] The dashboard updates live, latency under 2 s
- [ ] Stopping the simulator: within 10 s values are marked unreliable; after a restart acquisition recovers by itself
- [ ] A daily energy report by half-hour intervals is exported to Excel
- [ ] The Modbus inspector shows the request and response in hex with fields dissected; the parsing is covered by unit tests
- [ ] Scenarios 1 and 2 can be completed from start to finish

### Stage 2. Substation and single-line diagram

Result: the model gains a 110/35 kV substation, the operator sees it on a single-line diagram and performs switching. Roles come before the first command (ADR-0044). Features: OPS-02, 03, 09; LAB-04 (scenario 4).

- [ ] The positions of all devices on the diagram match the model and update live
- [ ] Opening a breaker de-energises the bay: power and current drop to zero on the dashboard
- [ ] A command to open a disconnector under load is rejected with a clear reason
- [ ] The interlock rules are covered by unit tests
- [ ] Every command needs confirmation and is logged
- [ ] The "viewer" role cannot send a command, neither from the UI nor through the API

### Stage 3. IEC 104

Result: the plant becomes a controlled station and the SCADA a control centre; commands go over IEC 104. Features: OPS-03 (over IEC 104); LAB-03, 04 (scenario 3), 08.

- [ ] After connecting, the SCADA performs a general interrogation and receives all status and measured points
- [ ] A telecontrol command follows select → execute; execute without select is rejected
- [ ] The inspector shows the ASDU type, cause of transmission and object address for every message
- [ ] APDU parsing and building are checked by tests on reference frames

### Stage 4. Protection, events and alarms

Result: on a short circuit the overcurrent protection trips, and everything that happens is visible in the event log and alarms. Features: OPS-04 (ISA-18.2), 05; LAB-04 (scenario 5), 05.

- [ ] A short circuit on a line from the fault panel makes the protection trip the breaker
- [ ] The SOE log shows protection pickup, trip and breaker opening in the right order with millisecond timestamps
- [ ] Alarms go through the ISA-18.2 states; the transitions are covered by tests
- [ ] The "Storm" scenario shows an alarm flood and a way to handle it (grouping, priorities)

### Stage 5. Historian and reports

Result: history is stored in TimescaleDB, trends and reports work over long periods. Features: OPS-06, 07 (month, PDF), 10 (UI).

- [ ] A 30-day trend opens in under 2 s (aggregation in the database)
- [ ] Report-by-exception storage with a deadband is configurable per tag
- [ ] A monthly energy and downtime report is exported to Excel and PDF
- [ ] An engineer adds a tag through the UI, and acquisition picks it up without a restart

### Stage 6. Dispatcher and control

Result: the dispatcher sets a power limit and the farm controller follows it. Features: OPS-08.

- [ ] The limit setpoint arrives over IEC 104 and is visible in the inspector
- [ ] Power decreases at the set ramp rate and does not exceed the limit for longer than a configurable time
- [ ] A "setpoint / actual" chart on the dashboard and an event when the limit is not met

### Stage 7. Extensions

Optional, each a separate release: OPC UA (plant server + LAB-07), IEC 61850 (protection relay, GOOSE), MQTT/Sparkplug B, PV and storage with frequency control. Criteria are written before each extension starts.

## Decisions and open questions

The main direction is chosen; the license, the name and how to implement IEC 104 are open.

**Decisions made:**

| Decision | Why |
| --- | --- |
| Domain — energy (renewable plant + substation) | Closer to the target jobs; specific protocols are valued more than "general" automation |
| Stack — C# / ASP.NET Core + Angular | A combination common in industry; existing Angular experience |
| One product, two layers (Operations + Lab) | Both a portfolio and a learning resource |
| T-shaped plan: first one finished slice, then protocols as modules | Completeness matters more than breadth for a portfolio; the architecture allows growth |
| First slice — Modbus TCP + IEC 104 | This is how real plants work: Modbus below, IEC 104 to the dispatcher |
| The project is open and meant for others | Learning value and visibility to employers |
| Use existing tools where they exist (OpenPLC, OPC PLC, Wireshark) | Effort goes into what others do not have: the SCADA, inspectors, scenarios |

**Open questions** (tracked in `docs/open-questions.md`):

- [ ] Project license: GPL (lib60870 and libiec61850 can be used) or MIT (then our own IEC 104 parser)?
- [ ] Our own IEC 104 parser or a library? Our own has more learning value, a library is faster and more reliable
- [ ] Project name
- [x] UI language: English (2026-12-12, NFR-09)
- [ ] Where to host the public demo and how much it costs
- [ ] Find a power-industry practitioner to review the model and scenarios
- [ ] Check the Operations feature list against 5–10 real job postings

## Model simplifications

The model is for learning: it is correct in principle, but not for engineering calculations. The list grows at every stage and is published in the README.

- The turbine power curve and the wind model are simplified; aerodynamics, turbulence and wake effects between turbines are not modelled. The curve is the steady-state table of an open reference design (IEA Wind Task 37, 3.4 MW) scaled by each type's rated power, not a measured curve of a real 3.6 or 4.2 MW model, so both turbine types reach rated power at the same wind speed (ADR-0030); and the turbine restarts right below cut-out speed, without the restart hysteresis of real turbines (planned with the operating modes). The wind is a generic mean-reverting random process (Ornstein–Uhlenbeck), not fitted to measured wind, without a daily cycle (`docs/research/wind-turbine/notes.md`).
- The expected power (ADR-0040) comes from the steady-state power curve; air density, wake and power limits are not considered. "15 % below is still normal" is a constant from ice loss studies that we use for any shortfall.
- The maximum power of a turbine type is 110 % of rated, our assumption: the turbines are fictional. The power above rated comes only from the Lab; the turbine model does not exceed it by itself.
- The wind speed a turbine reports is the wind of the model itself: no sensor error and no disturbance by the rotor.
- The electrical network has no load-flow calculation: currents and voltages are derived from power in a simplified way.
- Protection is represented by one overcurrent function with nominal settings; selectivity and auto-reclosing are not modelled.
- Interlocks are implemented as rules in code, not computed from the diagram topology.
- The system operator's requirements, the signal set and national regulations are not reproduced; addresses and the set of status and measured points are nominal.
- Protocol security (IEC 62351, TLS) is not enabled in the first stages; in real ICS networks it is mandatory.
- The turbine operator gateway (ADR-0034) offers OPC UA security mode None next to SignAndEncrypt, trusts any client certificate and lets anonymous clients read: lab convenience, so tshark can read the messages; a real gateway accepts only trusted certificates and authenticated users. The SCADA's OPC UA client likewise connects with security mode None and trusts any server certificate.
- Until the turbine operator gateway exists (ADR-0034), the SCADA polls the turbine processes directly over Modbus TCP; at a real plant the turbines sit on the turbine supplier's network and reach the plant SCADA through its OPC UA server behind a firewall (`docs/research/wind-park-gateway/`).
- Web access to the SCADA goes directly through the `app` network, without an industrial DMZ; at a real plant external connections terminate in a DMZ (Purdue level 3.5), and data is pushed out from level 2.
- Time is not synchronised by GPS/PTP; SOE millisecond timestamps come from the simulator clock.

Review of existing HMI interfaces and takeaways for the project: `04-hmi-references.md`.

Research on protocols, the domain and HMI, and when a topic counts as collected: `docs/research/README.md`.
