# 0013. Backend: modular monolith with a compiler-enforced acquisition boundary

- Status: Accepted
- Date: 2026-12-12, last changed 2026-12-24

## Context

Protocol knowledge must stay behind an anti-corruption layer, so that a new protocol is a new adapter and replacing the simulator is configuration. The server must grow by stages and stay small enough for one developer.

## Decision

**One process, modules = bounded contexts, each with a small public API:** Acquisition (connections, current values), PlantStructure (ADR-0039), Operations (ADR-0040), later History. Each chooses its own inner structure. They talk in process: a snapshot, and a stream of changes in which every message is self-contained.

**A module is a project, and the compiler guards it:** types are `internal` by default, only contracts and the entry point (`AddAcquisition()`) are public, tests use `InternalsVisibleTo`. A protocol package is referenced with **`PrivateAssets="compile"`**: without it the host can use the library directly; with `"all"` the DLL is not copied and the host crashes at run time (checked with FluentModbus 5.3.2).

`Command` is reserved for telecontrol; use cases are `…Request` and `…Handler`.

### Inside Acquisition

| Folder | Role | May use |
| --- | --- | --- |
| root | Public contract | — |
| `Quality/` | Rules, pure functions | root |
| `Api/` | REST and hub, adapters on `ITagValues` | root |
| `Polling/` | Poll loop, tag store; owns the port `IDeviceReader` | `Quality` |
| `Modbus/`, `OpcUa/` | Protocol adapters with their own settings | `Polling`, `Quality` |
| `Configuration/` | The settings section and its validator | the adapters, `Quality` |

`ArchitectureTests` compares the sources with this table; a new folder fails until it has a rule. The port speaks the language of the core (tag names, outcomes), never registers.

## Rejected

- **Clean Architecture projects:** split by technique; the Modbus adapter and alarm storage would share one Infrastructure project.
- **Microservices:** network calls and partial failures inside the server, on top of an unreliable field.
- **MediatR, AutoMapper, repositories:** indirection without a need here.

## Consequences

- One process is a single point of failure. SCADA systems answer that with a standby server, not with services: to research.
- A module that calculates values gives them back through the port `ICalculatedTags`, so there is one stream (ADR-0040).
