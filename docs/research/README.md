# Research

Material by topic. The collection plan and the "topic collected" criterion — `docs/concept/05-research-collection.md`. Template — `_template/`. In Claude Code: `/research <topic>`.

First round (needed for stage 0): `modbus`, `wind-turbine`, `inverters-meters` (as a sample register map), `hmi-isa101`.

| Folder | Topic |
| --- | --- |
| `modbus/` | Modbus TCP: functions, registers, word order, exceptions |
| `wind-turbine/` | Wind turbine: power curve, modes, signals |
| `inverters-meters/` | Public register maps (SunSpec, Eastron SDM630) |
| `hmi-isa101/` | High-performance HMI and alarm rules (ISA-101, ISA-18.2) |
| `iec104/` | IEC 60870-5-104 — for stages 2–3 |
| `ics-security/` | ICS security: Purdue model, IEC 62443, analysis of the 2015 attack — for stage 3 |
| `public-data/` | Open data: real wind, wind farm SCADA datasets, Polish and European power system — mapped to stages 1–7, not verified yet |
| `hmi-references/` | Screenshots and reviews of other systems (see `docs/concept/04-hmi-references.md`) |

`project-rationale/` is personal and gitignored.
