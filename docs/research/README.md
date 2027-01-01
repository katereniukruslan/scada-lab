# Research

Material by topic. Template — `_template/`. In Claude Code: `/research <topic>`.

First round (needed for stage 0): `modbus`, `wind-turbine`, `hmi-isa101`.

| Folder | Topic |
| --- | --- |
| `modbus/` | Modbus TCP: functions, registers, word order, exceptions |
| `wind-turbine/` | Wind turbine: power curve, modes, signals |
| `hmi-isa101/` | High-performance HMI (ISA-101) |
| [operational-control](operational-control/notes.md) | SCADA commands, target selection and outcome confirmation |
| `hmi-alarms/` | Alarms: states, delays, acknowledgement, time on screens (ISA-18.2, OPC UA Part 9) |
| `opc-ua/` | OPC UA: address space, quality, library — for ADR-0034 |
| `wind-park-gateway/` | How a plant SCADA reaches the turbines through the OEM's server or gateway |

A folder appears with its first note. Reviews of other systems: `docs/concept/04-hmi-references.md`.

`project-rationale/` is personal and gitignored.

## When a topic is collected

- [ ] `notes.md` follows the template; `sources.md` has the primary source or its free replacement
- [ ] new terms are in the ubiquitous language
- [ ] a protocol: one exchange is captured to pcap and dissected in Wireshark
- [ ] equipment: a signal list with units and ranges
- [ ] decisions for an ADR or a document are formulated
