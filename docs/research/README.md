# Research

Material by topic. The collection plan and the "topic collected" criterion — `docs/concept/05-research-collection.md`. Template — `_template/`. In Claude Code: `/research <topic>`.

First round (needed for stage 0): `modbus`, `wind-turbine`, `hmi-isa101`.

| Folder | Topic |
| --- | --- |
| `modbus/` | Modbus TCP: functions, registers, word order, exceptions |
| `wind-turbine/` | Wind turbine: power curve, modes, signals |
| `hmi-isa101/` | High-performance HMI and alarm rules (ISA-101, ISA-18.2) |
| `ics-security/` | ICS security: Purdue model, IEC 62443, analysis of the 2015 attack — for stage 3 |
| `public-data/` | Open data: real wind, wind farm SCADA datasets, Polish and European power system — mapped to stages 1–7, not verified yet |
| `opc-ua/` | OPC UA: address space, quality, library — for ADR-0034 |
| `wind-park-gateway/` | How a plant SCADA reaches the turbines through the OEM's server or gateway |
| `hmi-mobile/` | Is a phone or tablet variant needed |

A folder appears with its first note. Reviews of other systems: `docs/concept/04-hmi-references.md`.

`project-rationale/` is personal and gitignored.
