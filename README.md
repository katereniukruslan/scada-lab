# ScadaLab (working title)

[![CI](https://github.com/katereniukruslan/scada-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/katereniukruslan/scada-lab/actions/workflows/ci.yml)

A SCADA system for a virtual wind farm, built like a real product: turbines speak Modbus TCP, a gateway passes them on over OPC UA, a .NET server gives every value a quality and a time, and an Angular HMI shows it live. A Lab layer breaks things on purpose, to see what the operator would see.

> **Status: stage 0, walking skeleton, in progress.** The chain from the turbine to the browser works. Not built yet: history, alarms, commands. Known gaps are listed below.

## How it works

```mermaid
flowchart LR
  T["8 turbine simulators<br/>.NET, one process each"] -- "Modbus TCP" --> G["Turbine operator gateway<br/>.NET"]
  G -- "OPC UA" --> S["SCADA server<br/>ASP.NET Core"]
  S -- "REST snapshot +<br/>SignalR changes" --> H["HMI<br/>Angular"]
  H -. "faults, development only" .-> L["Lab service"] -.-> T
```

The SCADA does not know that its source is a simulator. With one turbine it reads Modbus directly; with the farm it reads the gateway. Only the configuration differs.

What is worth a look:

- **Bad data never looks like good data.** A lost link keeps the last value and marks it `Bad`, with a reason; it never becomes a zero. The rules are a pure function with a test for every boundary: [`QualityRules.cs`](scada/ScadaLab.Acquisition/Quality/QualityRules.cs), [ADR-0002](docs/decisions/0002-tag-quality-model.md).
- **Protocols stay in their adapters.** The server is a modular monolith and the compiler enforces the boundary: nothing above Acquisition can see a register or a NodeId ([ADR-0013](docs/decisions/0013-backend-modular-monolith.md)).
- **No lost changes without notice.** The browser takes a snapshot, then applies numbered changes; a gap in the numbers means a new snapshot ([ADR-0006](docs/decisions/0006-live-data-snapshot-deltas.md), [ADR-0038](docs/decisions/0038-live-data-at-scale.md)).
- **Tests use real frames.** The Modbus adapter is tested over TCP against the simulator's own server: timeouts, exceptions, reconnects.
- **An HMI that is calm when all is well**, after the ideas of ISA-101: colour only for deviations, quality never by colour alone.

## Run it

With Docker alone, the whole farm:

```bash
docker compose up --build     # then http://localhost:8080; WEB_PORT=8081 before the command takes another port
```

For development everything runs inside the dev container ([setup](docs/dev-environment.md)): VS Code with Dev Containers, and Docker.

```bash
cd frontend && pnpm install --frozen-lockfile && cd ..
scripts/dev.sh farm     # eight turbines, gateway, SCADA, Lab service and HMI in one window
```

Open <http://localhost:4200>. `scripts/dev.sh` without `farm` starts one turbine over Modbus, `scripts/dev.sh stop` stops everything.

Then break something, on the screen <http://localhost:4200/lab/faults> or from a terminal, and watch Overview:

```bash
scripts/sim offline WTG05     # after about 3 s: Bad, the last value stays; back: scripts/sim online WTG05
scripts/sim wind WTG03 26     # a storm above cut-out: 0 kW, and that is a real value; back: scripts/sim wind WTG03 auto
```

Predict first, then look: the [scenarios](docs/lab/scenarios.md) are written that way.

```bash
dotnet build && dotnet test                  # backend
cd frontend && pnpm lint && pnpm test        # frontend
```

## Known gaps

- No authentication, and OPC UA runs without security: for a lab machine only.

All findings of the last review: [docs/lab/ai-review-findings.md](docs/lab/ai-review-findings.md). The model is correct in principle, not for engineering calculations: [model simplifications](docs/concept/01-concept.md#model-simplifications).

## Repository

| Folder | What |
| --- | --- |
| [`simulator/`](simulator/README.md) | Turbine model with its own Modbus TCP server |
| `gateway/` | Turbine operator gateway: Modbus in, OPC UA out |
| `scada/` | The server and its modules: Acquisition, PlantStructure, Operations |
| `lab/` | Lab service: faults in the simulator, development only |
| `frontend/` | The HMI, the diagram engine, the generated API clients |
| [`plant/`](plant/README.md) | The turbine network in Containerlab: rings, cable and power faults |
| `tests/` | .NET tests |
| [`docs/`](docs/README.md) | Documentation; start with its map |

Stack: C# / .NET 11, ASP.NET Core, SignalR, FluentModbus, OPC Foundation UA .NET Standard, Angular 22 (signals, zoneless), NgRx SignalStore, Nx, xUnit, Vitest.

## What comes next

Close stage 0 (the gaps above), then history and alarms, a 110/35 kV substation with switching, IEC 60870-5-104. The full plan with acceptance criteria: [concept](docs/concept/01-concept.md).

## License

Not licensed yet: all rights reserved until a license is chosen.
