# ScadaLab (working title)

A learning lab for industrial automation in the power sector, built as a real product: a SCADA system for a virtual wind farm and a 110/35 kV substation that talks to its field devices over real industrial protocols (Modbus TCP first, then IEC 60870-5-104, OPC UA, MQTT/Sparkplug B, IEC 61850), plus a "lab" layer with protocol inspectors and fault scenarios.

> **Status:** stage 0 (walking skeleton) — documentation and dev container only. No code yet.

## Stage 0 goal

One wind turbine in the simulator → Modbus TCP → SCADA server builds a tag with quality and timestamps → SignalR → Angular shows the value live. `docker compose up` brings everything up; stopping the simulator turns the value "unreliable" (quality Bad) instead of zero.

```mermaid
flowchart LR
  SIM["Simulator<br/>(.NET, Modbus TCP server)"] -- "field network (internal)" --> SCADA["SCADA server<br/>(ASP.NET Core, SignalR)"]
  SCADA -- "app network" --> WEB["Web<br/>(Angular + nginx)"]
  WEB -- ":8080" --> USER["Browser"]
```

## Stack

C# / .NET 10 · ASP.NET Core · SignalR · Angular 22 (signals, zoneless) · Docker Compose · GitHub Actions

## Documentation

- [Concept, functions, acceptance criteria](docs/concept/01-concept.md)
- [Ubiquitous language](docs/concept/02-ubiquitous-language.md)
- [Stage 0 plan](docs/plan/stage-0.md)
- [Architecture decisions](docs/decisions/README.md)
- [Modbus register map](docs/modbus-map.md)

## Model simplifications

The model is correct in principle, not for engineering calculations. See the "Model simplifications" section in the [concept](docs/concept/01-concept.md).

## License

Not licensed yet: the repository is private. A license will be chosen before it goes public.
