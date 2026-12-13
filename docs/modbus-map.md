# Modbus register map — simulator

Status: **draft for stage 0**. Unit ID 1. Port 502 inside the simulator container; never published in `compose.yaml`. For debugging, the dev override exposes it as `127.0.0.1:5020` through a separate `debug` network (an `internal` network cannot publish ports — see ADR-0005). When running with `dotnet run` inside the dev container, listen on 5020 (ports below 1024 need root); the port comes from configuration.

Addresses are given as 0-based protocol addresses (what goes on the wire) and as 4xxxx reference numbers (what most tools and vendor manuals show). Mixing these two up is the most common Modbus mistake — always state which one you mean.

## Stage 0 (acceptance criteria)

| Protocol address | Reference | Name | Type | Unit | Access | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 0–1 | 40001–40002 | `WTG01.ActivePower` | float32 (2 registers) | kW | read | Word order: see ADR-0001 |
| 9 | 40010 | `WTG01.Heartbeat` | uint16 | — | read | +1 every second, wraps at 65535 → 0 |

## Proposed for stage 0+ (optional, not in criteria)

| Protocol address | Reference | Name | Type | Unit | Notes |
| --- | --- | --- | --- | --- | --- |
| 2–3 | 40003–40004 | `WTG01.WindSpeed` | float32 | m/s | Same word order as power |
| 4 | 40005 | `WTG01.Mode` | uint16 enum | — | 0 = Stopped, 1 = Running, 2 = Idle (low wind), 3 = Fault, 4 = Maintenance — names to match `TurbineMode` in the ubiquitous language |

## Open points

- Word order for float32 (ADR-0001): the Modbus spec only defines big-endian byte order inside one 16-bit register; the order of the two registers of a 32-bit value is not standardized, and real devices use both "ABCD" (high word first) and "CDAB" (low word first). The SCADA tag config must support both; the simulator picks one and documents it here.
- Later stages: compare with public register maps (SunSpec models, Eastron SDM630) collected in `docs/research/inverters-meters/` before extending this map.
