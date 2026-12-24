# 0013. Backend: modular monolith with a compiler-enforced acquisition boundary

- Status: Accepted
- Date: 2026-12-12

## Context

The SCADA server must:

- keep all protocol knowledge behind an anti-corruption layer (rule 1 in `CLAUDE.md`), so that a new protocol is a new adapter and replacing the simulator is a configuration change;
- move live values from the field to the browser in under 2 seconds;
- grow by stages (Operations, History, Lab) without rewriting what exists;
- stay simple enough to be explained line by line while C# and .NET are being learned.

The bounded contexts are already defined in `docs/concept/02-ubiquitous-language.md`: Station, Acquisition, Operations, History, Lab. Station lives in the simulator (a separate process acting as a field device, rule 3).

Two levels of decision are needed: macro (how to split the system) and micro (how to organise code inside each part).

## Options considered

Macro:

1. Plain monolith, no internal boundaries — fastest start; coupling grows with every feature, and protocol types leak upward.
2. Clean Architecture in four projects (Domain, Application, Infrastructure, Api) — well known in .NET; splits by technical role, not by domain: the Modbus adapter and future alarm storage end up in one Infrastructure project; much ceremony for a small codebase.
3. Microservices per context — real boundaries, but network calls, serialization, partial failures and deployment overhead inside the server, on top of the unreliable field network we already have to handle.
4. **Modular monolith: one process, modules = bounded contexts, each with a small public API** — boundaries without a network; a module can still be extracted later.

Boundary enforcement:

1. Folders + architecture test — checked by `dotnet test`, after compilation.
2. **Separate project per critical module + `internal` + explicit project references** — checked by the compiler.
3. Separate project for every module and its contracts — strongest, most projects.

## Decision

1. **Modular monolith.** Modules match bounded contexts: Acquisition (stage 0), Operations, History, Lab (later). One deployable SCADA server; the simulator stays a separate process.
2. **Each module picks its own internal structure, following its nature:**

   | Module | Owns | Public API | Internal structure |
   | --- | --- | --- | --- |
   | Acquisition | Connections, point bindings, **current tag values** | `TagValue`, snapshot with version, stream of changes | Pipeline: poll → decode → quality → store → publish; pure functions for decoding and quality rules |
   | Operations | Alarm state, command log, interlocks | Commands, alarms | Vertical slices + rich domain model (interlocks, ISA-18.2 alarm states) |
   | History | Value archive | Trend and report queries | Simple query slices |
   | Lab | Recorded frames, scenarios | Inspectors, scenarios | Simple slices |

3. **Current tag values belong to Acquisition.** The tag store is Acquisition's internal implementation; the snapshot and the change stream are its public API. There is no separate "live data" module.
4. **Modules communicate in process.** Synchronously through the public API (snapshot); asynchronously through a bounded `Channel<TagValue>` stream (event-carried state transfer: each message is self-contained). No module reads another module's internal state.
5. **Acquisition is a separate project, and the compiler enforces its boundary:**
   - types are `internal` by default; only contracts and the module entry point (`AddAcquisition()` / endpoint mapping) are `public`;
   - unit tests reach internals through `InternalsVisibleTo`;
   - the Modbus library reference uses `PrivateAssets` so it does not flow to the host or other modules.

   Other modules: decide when each appears — separate project, or folder plus architecture test.
6. **Naming:** application use cases are `…Request` / `…Handler`; `Command` is reserved for telecontrol of equipment (see "Trap words" in the ubiquitous language).
7. **Architecture tests only for rules the compiler cannot check.** A banned-API analyzer for `DateTime.Now` / `DateTime.UtcNow` (rule 7) will be proposed in week 2; it is a new dependency and needs approval.

Stage 0 layout:

```
scada/ScadaLab.Scada/               host: Program.cs wires modules; API, SignalR hub
scada/ScadaLab.Acquisition/         module: public contracts, internal Modbus adapter
tests/ScadaLab.Acquisition.Tests/   unit tests (decoder, quality rules) via InternalsVisibleTo
tests/ScadaLab.IntegrationTests/    SCADA ↔ real simulator Modbus server
```

### Inside Acquisition (added 2026-12-13)

Ports and adapters with a functional core. Folders and the dependencies each may have:

| Folder | Role | May depend on |
| --- | --- | --- |
| root | Public contract: `TagValue`, `DataQuality`, `QualityReason`, `AddAcquisition` | — |
| `Quality/` | Core: data quality rules (ADR-0002), pure functions, time as an argument | root |
| `Api/` (added 2026-12-14) | Delivery adapters: REST (`TelemetryApi.MapTelemetry`) and the SignalR hub (`TelemetryHub`), response and message types, their mapping from `TagValue` (ADR-0015, ADR-0018) | root only: the port `ITagValues` |
| `Polling/` | Shell: poll loop, tag store, logs; owns the port `IDeviceReader` | `Quality` |
| `Modbus/` | Adapter: its own settings, connection, decoding; implements `IDeviceReader` | `Polling` (the port), `Quality` |
| `OpcUa/` | Adapter (ADR-0034): its own settings, sessions, status mapping; implements `IDeviceReader`; registers the OPC UA client | `Polling` (the port), `Quality` |
| `Configuration/` | The `Acquisition` section: shared rules plus one subsection per protocol; validator | `Modbus`, `OpcUa`, `Quality` |

- **A protocol owns its settings.** Host, port, Unit ID, register address and word order live in `Modbus/` (`Acquisition:Modbus:Devices`), not in a shared configuration: an IEC 104 device has none of them. A first version kept them in `Configuration/` and created a `Modbus ↔ Configuration` cycle.
- **The port belongs to its consumer** (dependency inversion): `Polling/IDeviceReader` speaks the core's language (`ReadOutcome`, tag names), never registers. Polling does not know which protocol it reads. IEC 104 (stage 3) is a new folder `Iec104/` with its own reader.
- **The module publishes values through one port** (added 2026-12-14): `ITagValues` in the root — `Snapshot()` (query) and `Changes()` (a stream of every change, one queue per subscriber, so a slow subscriber never holds up polling). `Polling/TagStore` implements it. Transport is an adapter on that port: REST and SignalR now, History and the Lab recorder later. A delivery adapter sees only the port, never the store, so it could move to the host or a project of its own unchanged.
- **Only the composition root** `AcquisitionServiceCollectionExtensions` knows every folder: it creates one reader per configured device.
- **Only the `Modbus/` folder** references FluentModbus: the connection (`ModbusDeviceConnection`) and the decision table of its exceptions (`ModbusFailures`, unit-tested row by row). **Only the `OpcUa/` folder** references the OPC UA stack. Each adapter also owns its registration (`ModbusRegistration`, `OpcUaRegistration`) and the checks of its settings (`ModbusOptionsRules`, `OpcUaOptionsRules`, since 2026-12-22); the composition root passes it the configured devices, so an adapter does not depend on `Configuration`. Both rules are tests.
- **Checked by a test, without packages:** `tests/ScadaLab.Acquisition.Tests/ArchitectureTests.cs` reads `ScadaLab.Acquisition.<Folder>` references in the sources and compares them with the table above. A new folder fails the test until it gets a rule. Verified: adding `using ScadaLab.Acquisition.Modbus;` to `Quality/QualityRules.cs` fails with "Quality/QualityRules.cs uses Modbus". A text check does not see short qualified names written inside the module; a package such as ArchUnitNET (Apache-2.0) would check compiled types — to decide when a second protocol arrives.

Not used now, with reasons: MediatR / CQRS libraries (indirection for three endpoints), AutoMapper (manual mapping is clearer and compiler-checked), repositories (no database in stage 0), Clean Architecture layers (split by technique, not by domain), third-party loggers (built-in `ILogger` is enough).

## Consequences

- The anti-corruption layer is a compiler error, not a convention: verified on 2026-12-12 with throwaway projects —
  - host using an `internal` adapter → `CS0122`;
  - a module without `<ProjectReference>` → `CS0246`;
  - tests with `InternalsVisibleTo` compile, the host is still blocked;
  - without `PrivateAssets`, the host could use the referenced library directly (transitive leak); with `PrivateAssets="all"` or `"compile"` → `CS0246`, and the host still runs.
- **Checked with the real NuGet package (2026-12-13), FluentModbus 5.3.2:** a class library references the package, a host references the library. The working value is **`PrivateAssets="compile"`**.

  | `PrivateAssets` | Host uses the library's types directly | Host runs code of the module that uses the library |
  | --- | --- | --- |
  | not set | compiles (transitive leak) | runs |
  | `"all"` | `CS0246` | **crashes at runtime: `FileNotFoundException`, the package DLL is not copied to the host** |
  | `"compile"` | `CS0246` | runs, the DLL is copied |

  So `"all"` closes the boundary but breaks the application; `"compile"` hides the API from the host and keeps the runtime asset.
- One process is a single point of failure. In SCADA this is addressed by server redundancy (hot standby), not by splitting into services — to research, not in scope for stage 0.
- Acquisition can later run on an edge node close to the equipment: the boundary and the change stream already exist. How real SCADA systems split acquisition (front-end processors, gateways) — to research.
- Adding History or Operations means subscribing to the change stream; Acquisition does not change.
- An Outbox is not needed while the stream is in memory; reconsider when a command must be logged and sent atomically (stage 3–4).

## Deviations

- 2026-12-24 — The Operations module exists as a project of its own (ADR-0040). Acquisition did change after all: the port `ICalculatedTags` takes values another module calculated, so they stay in the one stream.
