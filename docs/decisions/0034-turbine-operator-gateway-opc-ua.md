# 0034. Turbines reach the plant SCADA through a turbine operator gateway over OPC UA

- Status: Accepted
- Date: 2026-12-22, last changed 2026-12-26

## Context

A plant SCADA usually does not poll turbine controllers. In the one design read in full [Cisco Wind Farm 1.3], the turbine supplier has its own network; inside it the turbines speak Modbus, and an OPC UA gateway hands their data to the plant through a firewall. Polling the turbines directly would also hide the hardest lesson: a dead turbine behind a live gateway.

## Decision

A separate process, `gateway/ScadaLab.TurbineGateway`, polls the turbines over Modbus and serves OPC UA. The SCADA reads it with an OPC UA adapter behind the same port as Modbus (ADR-0013). Library: OPC Foundation UA-.NETStandard 2.0.4, MIT since 2025-12-04 (checked in `LICENSE` and the packages); it needs .NET 11 (ADR-0004).

**Quality has to survive two hops:**

| In the gateway | It publishes | The SCADA shows |
| --- | --- | --- |
| A value | `Good`, SourceTimestamp = its poll time | `Good` |
| The turbine is silent | `Bad_NoCommunication`, NULL [UA Part 8 7.3] | `DeviceUnreachable` after 3 s, last value kept |
| A Modbus exception | `Bad_DeviceFailure`, NULL | `SourceError` |
| Its own bug | `Bad_InternalError`, NULL | `SourceError` |
| A frozen turbine | `Good`, and a `Heartbeat` that stands still | `Uncertain (DeviceStale)`, for that turbine only |
| Node unknown, access denied | the service's code | `ConfigError` |

- Any other Bad or Uncertain code is `SourceError`, with the real code in the log. Servers differ in the codes they choose.
- The SCADA also reads `ServerStatus/State` [UA Part 5 12.6]: while shutting down, the gateway answered `Good` with frozen values for about 5 s (our experiment, `docs/research/opc-ua/notes.md`).
- **The gateway passes the heartbeat on and judges nothing.** The rule stays in one place (ADR-0002, D6), and OPC UA has no code for it: `Uncertain_LastUsableValue` is not for a stale value [UA Part 8 7.3]. The SCADA is told one name, `HeartbeatName`: the counter stands beside the tags of each turbine.
- Inside the gateway a protocol is an adapter behind `ITurbineReader`.

## Rejected

- **Direct polling as the normal way:** it stays for development with one turbine.
- **A gateway that serves Modbus:** no quality or time per value, and no source for such a design.

## Consequences

- Above Acquisition nothing changed: tags kept their names. That was a test of ADR-0013.
- Not done: security (mode None today), the gateway in the Containerlab field behind a firewall.
- To ask a practitioner: what real gateways send for a lost or a frozen turbine, and what plants in Poland use.
