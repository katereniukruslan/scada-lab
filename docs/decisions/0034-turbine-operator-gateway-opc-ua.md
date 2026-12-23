# 0034. Turbines reach the plant SCADA through a turbine operator gateway over OPC UA

- Status: Accepted
- Date: 2026-12-22

## Context

Since 2026-12-22 the SCADA polls the eight turbine processes of `demo-8` directly over Modbus TCP (`appsettings.Farm.json`). The research `docs/research/wind-park-gateway/` shows that a plant SCADA usually does not do that. In the one design read in full [Cisco Wind Farm 1.3]:

- the turbine supplier runs its own network ("turbine operator network"), which "runs separately from a wind farm operator's network" and "interconnects with it via a firewall for the exchange of turbine telemetry data";
- inside it, turbine PLCs talk Modbus TCP to the supplier's SCADA;
- upward, "an OPC-UA gateway/server … translates turbine telemetry data (for example, SCADA MODBUS) into OPC-UA protocol messages"; the plant side is an OPC UA client; the firewall lets TCP 4840 (also 4843, 4990) through;
- the plant SCADA still polls its own PLCs and I/O directly (DNP3, Modbus, T104).

The concept puts OPC UA in stage 7 as an extension ("integrating the plant SCADA with other systems"). By the source, it is the path between the turbines and the plant SCADA, so it belongs much earlier.

What stays unknown: how a real park server reports a turbine it cannot reach (the guide says nothing about quality), and whether onshore plants in Poland use OPC UA or another protocol toward the OEM (question 5 for a practitioner).

## Options considered

1. **Keep direct polling, record it as a simplification.** Cheapest. But the plant looks unlike a real one, and the hardest lesson (a dead turbine behind a live gateway) never appears.
2. **A gateway that serves Modbus upward** (a block or a Unit ID per turbine). Reuses our Modbus adapter. But Modbus has no quality or timestamp per value: the gateway needs a home-made status register, and the design follows no source.
3. **A gateway that serves OPC UA upward, as in the source.** Matches the design read; OPC UA carries a status and timestamps with each value (to verify: OPC UA Part 4 StatusCode, Part 8 DataValue), so "turbine unreachable" can travel as quality. Costs a new protocol and a library whose licence affects the project licence.

## Decision

Option 3, inside stage 0 (developer's decision, 2026-12-22). A separate gateway process on the turbine operator side polls the turbine processes over Modbus TCP and serves their data as an OPC UA server; the SCADA gets an OPC UA adapter in Acquisition and reads the turbines only through the gateway. In the Containerlab field the gateway sits between the turbine rings and the SCADA, behind a firewall that lets only OPC UA through.

The library is chosen after the `opc-ua` research and recorded here as a deviation; adding it needs the developer's consent (licence first).

## Consequences

- **Order of steps:** research `opc-ua` (concepts, quality, timestamps, libraries and licences, a third-party client for checks) → gateway with a minimal address space (`WTGnn.ActivePower`, quality per turbine) → OPC UA adapter in the SCADA with a "through the gateway" configuration → the field: gateway node, two zones, firewall, scenarios and captures on both sides.
- **Above Acquisition nothing changes:** tags keep their names, only the point binding moves from a register to an OPC UA node. This is a test of ADR-0013.
- **The Modbus adapter stays:** the plant's own devices (later a meter, the substation) are polled directly, as in the source. Direct polling of turbines (`appsettings.Farm.json`) remains for development until the gateway path works, then becomes the exception.
- **Quality across the gateway is the core lesson:** the gateway must turn "turbine not answering" into `Bad` on that turbine's values, and its own heartbeat freezing into `Uncertain`. Rule 2 (never replace missing data) now has two hops.
- **Concept:** OPC UA moves from stage 7 to stage 0 for this role; IEC 104 stays the link to the dispatcher (stage 3).
- **Stage 0 grows again;** week 4 (Docker, CI, `v0.1`) waits.
- **Licence:** OPC Foundation UA .NET Standard is dual (GPL / RCL) per the concept; the choice may force the project licence (open question).
- **Verify:** a third-party OPC UA client reads the gateway; stopping one turbine makes only its tags `Bad` in the SCADA within the comm-loss time; stopping the gateway makes all turbine tags `Bad`; a Wireshark capture shows Modbus on the turbine side and OPC UA on the plant side.

## Deviations

- 2026-12-22 — the licence risk under Consequences no longer holds: OPC Foundation UA-.NETStandard is MIT since 2025-12-04 (commit #3388); checked in the repository `LICENSE` and the nuspec files of Core, Client and Server 2.0.4, with their third-party dependencies (BouncyCastle.Cryptography, BitFaster.Caching: MIT). The concept's "dual GPL / RCL" described the earlier state.
- 2026-12-22 — library chosen (developer's consent): OPC Foundation UA-.NETStandard 2.0.4, MIT — `OPCFoundation.NetStandard.Opc.Ua.Server` in the gateway, `OPCFoundation.NetStandard.Opc.Ua.Client` in Acquisition with `PrivateAssets="compile"` like FluentModbus (ADR-0013). Alternatives and their state: `docs/research/opc-ua/notes.md`.
- 2026-12-22 — what the gateway publishes (developer's consent, step 1b): a turbine that does not answer → `Bad_NoCommunication` with a NULL value [UA Part 8 7.3], [UA Part 4 7.11]; the SCADA keeps the last value itself (ADR-0002), the gateway does not. A Modbus exception response → `Bad_DeviceFailure`. SourceTimestamp = the gateway's poll time, since Modbus carries no time and the gateway is the first to stamp the value. Seen 2026-12-22 against a live simulator: Good with value, then `BadNoCommunication`/NULL at the next poll after the turbine stopped.
- 2026-12-22 — step 2, the SCADA reads the gateway (developer's consent): an OPC UA adapter in Acquisition behind the same `IDeviceReader` port. The gateway is one device with eight tags; the Read service once a second (subscriptions later); NodeIds found by browse path (TranslateBrowsePathsToNodeIds) after each connect and after each failure. `Good` → value with the gateway's SourceTimestamp (ADR-0002, D3a); `Bad_NoCommunication`, `Bad_WaitingForInitialData` → lost link with the usual grace; other Bad and Uncertain → `ConfigError` with the real code in the log, until a reason of their own. Link check: `Server/ServerStatus/State` [UA Part 5 12.6] — FAILED, NO_CONFIGURATION, SUSPENDED and SHUTDOWN count as a lost link, because the gateway answered Good with frozen values for ~5 s in SHUTDOWN (our experiment, `docs/research/opc-ua/notes.md`). The `farm` profile reads the gateway; device lists moved from `appsettings.json` to `appsettings.Development.json` (WTG01 over Modbus) and `appsettings.Farm.json` (the gateway). Seen live: Good with the gateway's time, `link down (server state 4)` on stop, Bad after 3 s with the last value, Good again ~3 s after a restart.
- 2026-12-22 — the Client package requires `Microsoft.Extensions.*` 11; the project moved to .NET 11 (ADR-0004, deviation).
- 2026-12-22 — a bug in the gateway (developer's consent): an unexpected exception during a poll → `Bad_InternalError` with a NULL value, "An internal error occurred as a result of a programming or configuration error" [UA Part 4 7.38] 7.38.2. Before, the poll loop went on but the variable kept its last value as `Good`, so no client could tell. The table lists the code for services; using it as the status of a value is our choice, what real gateways send is to verify. The SCADA shows it like other Bad codes, as `Bad (ConfigError)` with the real code in the log; `InternalError` (ADR-0002, D7) stays for a bug in the SCADA itself. Checked by `TurbinePollerTests`.
- 2026-12-22 — the status mapping gets reasons of its own (developer's consent, ADR-0002 D8), replacing `ConfigError` for every other code in the entries above: `Bad_NoCommunication`, `Bad_WaitingForInitialData` → `DeviceUnreachable`; `Bad_NodeIdInvalid`, `Bad_NodeIdUnknown`, `Bad_AttributeIdInvalid`, `Bad_NotReadable`, `Bad_UserAccessDenied`, or a Good value that is not a number → `ConfigError`; every other Bad and every Uncertain → `SourceError`, the real code in the log. Servers do differ: OPC Foundation's UA-EdgeTranslator (read at commit db00fdf, not run) publishes `Bad_DataUnavailable` for a silent device, a rejected request and an unexpected error alike. Seen live with the demo farm: one turbine stopped → its tag `DeviceUnreachable`, the others Good; the gateway stopped → all eight `CommFailure`; the gateway back with a wrong register address → seven `SourceError`, the stopped one `DeviceUnreachable`; last values kept throughout.
- 2026-12-22 — the gateway is ready for turbine protocols other than Modbus, none is added (developer's request): polling and the address space know a turbine only as `Polling/ITurbineReader`, Modbus is an adapter in `Modbus/` with its own settings (`Gateway:Turbines` and `Gateway:Registers` moved to `Gateway:Modbus`). A new polled protocol is a folder with a reader, a `Gateway:<Protocol>` subsection, its ids in `GatewayOptions.TurbineIds` and a registration line in `Program.cs`. Checked by `ArchitectureTests` of the gateway. A protocol that reports by itself does not fit this port (`docs/open-questions.md`).
