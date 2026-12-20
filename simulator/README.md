# ScadaLab.Simulator

A virtual wind turbine that behaves like a real field device: a separate process with its own Modbus TCP server (architecture rule 3). The SCADA reads it over the network and does not know it is a simulator.

Stage 0: one turbine per process, of a type from configuration (`3.6MW` by default, or `4.2MW`); wind, active power and a heartbeat recalculated once a second; power and heartbeat served in holding registers per `docs/modbus-map.md`.

## Run

```bash
dotnet run --project simulator/ScadaLab.Simulator
# first "Turbine WTG01, type 3.6MW: rated 3600 kW, ...", then once a second: "Wind 8.2 m/s, active power 2116.5 kW, heartbeat 2"; Ctrl+C stops cleanly

mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost   # active power, HR 40001–40002
mbpoll -m tcp -p 5020 -a 1 -r 10 -c 1 -t 4 -1 localhost          # heartbeat, HR 40010
```

Settings live in `appsettings.json`, section `Simulator`. Any of them can be overridden without editing the file:

| Setting | Default | Meaning |
| --- | --- | --- |
| `Simulator:Turbine:TickPeriod` | `00:00:01` | How often the state is recalculated |
| `Simulator:Turbine:Id` | `WTG01` | Name of this turbine in the farm, in the first log line; letters, digits, '-' (ADR-0029) |
| `Simulator:Turbine:Type` | `3.6MW` | Which entry of `Simulator:Turbine:Types` this process plays (ADR-0030) |
| `Simulator:Turbine:Types:<name>` | `3.6MW`, `4.2MW` | A turbine type: `RatedPowerKw`, `CutInMs`, `CutOutMs`, `ReCutInMs` (used from the operating modes step), `PowerTable` (a CSV in `Turbine/PowerTables/`) |
| `Simulator:Wind:MeanMs` | 8 | Long-run average wind speed, m/s |
| `Simulator:Wind:StdDevMs` | 2 | Spread around the mean, m/s; 0 freezes the wind (useful for exact checks) |
| `Simulator:Wind:CorrelationTime` | `00:01:00` | How long a gust "remembers" itself |
| `Simulator:Wind:InitialMs` | mean | Wind speed at start |
| `Simulator:Wind:Seed` | random | Fixed seed for a repeatable run |
| `Simulator:Modbus:Port` | 5020 | TCP port (502 is the standard Modbus port; below 1024 needs root) |
| `Simulator:Modbus:UnitId` | 1 | The Unit Identifier the device answers to |
| `Simulator:Faults:FreezeAfter` | off | Fault for scenario S-03: after this time the logic hangs — the registers stop changing, the Modbus server keeps answering |

```bash
dotnet run --project simulator/ScadaLab.Simulator -- --Simulator:Wind:StdDevMs=0   # command line
Simulator__Wind__MeanMs=14 dotnet run --project simulator/ScadaLab.Simulator       # environment variable (Docker)
```

An invalid value (for example a negative spread) stops the process at start with `OptionsValidationException`.

A farm of several turbines, one process each, from a list in `farms/` (ADR-0029): `scripts/farm.sh`, see `COMMANDS.md`, "Wind farm".

More checks, wrong requests and troubleshooting: `COMMANDS.md`.

## How it works

```
appsettings.json ─► Options, validated at start
                         │
 ┌──────────── TurbineWorker (shell: timer, log) ─────────────┐
 │  every tick:                                               │
 │   WindModel.Advance(period)        command: the wind moves │
 │   state.Next(wind.CurrentMs, PowerCurve)   pure function   │
 │   sink.Publish(state)              does not know the sink  │
 └──────────────────────────────┬─────────────────────────────┘
                                ▼
             ModbusDevice (the only class that knows FluentModbus)
               RegisterMap.Write    ─► HR 0–1 float32 ABCD, HR 9 heartbeat
               RegisterMap.Validate ◄─ every client request
                                ▼
                      TCP 5020 ─► mbpoll / SCADA
```

**Start order.** Hosted services start one after another in registration order. `TurbineWorker` is registered first and publishes the first state in `StartAsync`; only then does `ModbusDevice` open the port. A client never reads registers the model has not written: no zeros at start (architecture rule 2).

**One tick.** The wind model advances by one period, `TurbineState.Next` computes the new power from the power curve and increments the heartbeat, the state goes to the Modbus registers and to the log.

**Device behaviour.** The simulator answers like a real device would, not like a library with default settings:

| Request | Answer |
| --- | --- |
| Function 03 inside one block (HR 0–1 or HR 9) | Values |
| Function 03 outside the map or across the gap HR 2–8 | Exception 02 Illegal Data Address |
| Any other function | Exception 01 Illegal Function |
| Another Unit ID | No answer; the client times out |

## Domain model

- **Power curve** (`Turbine/PowerCurve.cs`, `Turbine/PowerTable.cs`, ADR-0030): 0 below cut-in (3 m/s); between cut-in and cut-out the type's rated power times the fraction from the IEA 3.4 MW reference table (`Turbine/PowerTables/iea-3.4-130-rwt.csv`, Apache-2.0, licence file next to it), linear interpolation between rows, rated power from 9.81 m/s; 0 from cut-out (25 m/s, protective stop).
- **Wind** (`Weather/WindModel.cs`): an Ornstein–Uhlenbeck process, a random signal pulled back to its mean. The exact update over a step is used, so the statistics do not depend on the tick period.
- **Heartbeat**: +1 every tick, one uint16 register, wraps 65535 → 0. The SCADA uses it to tell a live device from a hung one.

Simplifications are listed in the concept, "Model simplifications", and sources in `docs/research/wind-turbine/`.

## Code map

| File | Responsibility | Design idea |
| --- | --- | --- |
| `Program.cs` | Wires everything together | Composition root, dependency injection |
| `Weather/WindOptions.cs`, `Turbine/TurbineOptions.cs`, `Modbus/ModbusOptions.cs` | Settings and their validation | Configuration, not code (architecture rule 4) |
| `Weather/WindModel.cs` | Wind speed over time | Command–query separation; randomness injected |
| `Turbine/PowerCurve.cs` | Wind → active power | Pure function over intervals; precondition |
| `Turbine/TurbineState.cs` | State, transition function, sink interface | State + transition function; publisher does not know subscribers |
| `Turbine/TurbineWorker.cs` | Timer loop, publishing, logging | Functional core, imperative shell |
| `Modbus/RegisterMap.cs` | Addresses, request rules, register encoding | Symbolic constants; device "firmware" |
| `Modbus/ModbusDevice.cs` | Modbus TCP server | Information hiding |
| `Faults/FaultOptions.cs` | Injected faults (frozen logic) | Configuration, not code; runtime switching is LAB-05 |

## C# and .NET notes

| Feature | Where | What it does | TypeScript / Angular analogue |
| --- | --- | --- | --- |
| Generic Host (`Host.CreateApplicationBuilder`) | `Program.cs` | Builds the app: configuration (appsettings, environment, command line), logging, DI | `bootstrapApplication` with providers |
| DI, `AddSingleton` | `Program.cs` | One instance for the whole process | `providedIn: 'root'` |
| One instance, two roles | `ModbusDevice` as `ITurbineStateSink` and hosted service | Register the class once, expose it under two types | `useExisting` |
| Options pattern, `Validate`, `ValidateOnStart` | `Program.cs`, `*Options.cs` | Binds a config section to a class and checks it before the app runs | `InjectionToken` with config + an initializer that fails the start |
| `BackgroundService`, `IHostedService` | `TurbineWorker`, `ModbusDevice` | Long-running services with `StartAsync` / `ExecuteAsync` / `StopAsync` | Service with init and `ngOnDestroy` |
| `CancellationToken` | `ExecuteAsync(stoppingToken)` | Signal "the app is stopping" | `AbortSignal` |
| `PeriodicTimer` + `TimeProvider` | `TurbineWorker` | Async ticks; the clock can be replaced in tests (architecture rule 7). At most one missed tick is remembered, so the heartbeat counts ticks, not seconds | `interval()` with a test scheduler |
| `record` | `TurbineState`, `PowerCurve` | Immutable data with value equality; `Next` returns a new instance | `Readonly<…>` plus deep equality |
| Primary constructors | `WindModel(WindOptions options, Random random)` | Constructor parameters available in the whole class | Constructor injection with `private readonly` |
| `internal`, `sealed`, `InternalsVisibleTo` | All classes | Not visible outside the assembly, not inheritable; the test project still sees them | No `export`; a test-only exception |
| Nullable reference types | `TurbineState? _state` | The compiler tracks what may be null; warnings are errors here | `strictNullChecks` |
| `unchecked` | `TurbineState.Next` | Marks the 65535 → 0 overflow as intended | — (JS numbers do not overflow this way) |
| `lock` | `ModbusDevice.Publish` | Only one thread at a time touches the register buffer, so a float32 is never read half old, half new | — (single-threaded JS) |
| `Span<short>` | `RegisterMap.Write` | A view over memory without copying | `Uint16Array` over an `ArrayBuffer` |
| Pattern matching | `wind.Seed is int seed`, `Port is > 0 and <= 65535` | Type test with binding; range test | Type guards, chained comparisons |
| Collection expressions, tuples | `Blocks = [(0, 2), (9, 1)]`, `foreach (var (start, count) in Blocks)` | Short array literals; deconstruction | Array literals; destructuring |
| Structured logging | `LogInformation("Wind {WindSpeedMs:F1} …", …)` | Named fields, not string concatenation | — |
| `ArgumentOutOfRangeException` | `PowerCurve`, `WindModel` | Precondition broken → fail loudly | `throw new RangeError(...)` |
| xUnit `[Fact]`, `[Theory]` + `[InlineData]` | `tests/ScadaLab.Simulator.Tests` | One test; a table-driven test | `it(...)`; `test.each` |

## Tests

`dotnet test` runs `tests/ScadaLab.Simulator.Tests`:

- `PowerCurveTests` — every region boundary, one point inside the cubic region, monotonic growth, an impossible wind speed throws;
- `WindModelTests` — repeatable with a seed, exponential return to the mean, long-run mean and spread, never negative;
- `TurbineStateTests` — start state, next state, heartbeat wraparound, the previous state stays unchanged;
- `RegisterMapTests` — allowed reads, exception 02 and 01, the bytes of 3600.0 in ABCD order.

The timer loop and the network are checked by hand: `mbpoll` and the scenarios S-01, S-04, S-05, S-06 in `docs/lab/scenarios.md`.

## Known limitations

- No turbine mode: 0 kW looks the same for calm, storm stop and fault (stage 1, `TurbineMode`).
- Turbine parameters are fixed in code (`PowerCurve.Default`); stage 1 needs two turbine types.
- Power follows the wind instantly, without ramp limits.
- Modbus has no authentication; the simulator relies on network isolation (architecture rule 9).
