# 0039. Station layout: the server says what the station consists of

- Status: Accepted (server done, frontend ahead)
- Date: 2026-12-23

## Context

The turbines of the farm are written in four places: the farm list of the simulator, the gateway settings, the tags of the SCADA and a constant in the frontend (`farm.scheme.ts`). Rated power and the order on the cable exist, for the HMI, only in that constant. A ninth turbine appears on Overview by itself, because its tags do, but not on the diagram; the turbine screen needs rated power to show the load. ADR-0008 planned a `station-layout` endpoint.

## Options considered

What it says:

1. **The whole drawing with coordinates** (ADR-0008) — any diagram without frontend changes; somebody has to place every turbine by hand, on the server, which then knows the size of a symbol.
2. **What there is and how it is connected** — the frontend places it: a wind farm is feeders with turbines on them, which is regular enough to be laid out by a rule.

Where it lives:

1. **In Acquisition** — it knows the devices already; but it is about collecting values, and reports or alarms would depend on it for a list of turbines.
2. **In the host** — the host only wires modules (ADR-0013).
3. **A module of its own** — one more project; its own contract, version and client.

## Decision

A module `ScadaLab.StationLayout` with `GET /api/v1/station-layout`. No coordinates. The data comes from the section `StationLayout` of the SCADA settings, checked at start.

**The hierarchy and the names follow the CIM of IEC 61970**, the model grid operators exchange networks in (in Europe as the CGMES profile), whose class documentation is open. It is a small part of the CIM in plain JSON, not the CIM exchange format:

| Ours | CIM 17 |
| --- | --- |
| `substation` | [`Substation`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/Substation.html) |
| `voltageLevels[]`, `nominalVoltageKv` | [`VoltageLevel`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/VoltageLevel.html), `BaseVoltage.nominalVoltage` |
| `busbarSections[]` | [`BusbarSection`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/BusbarSection.html) |
| `powerTransformers[]` | [`PowerTransformer`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/PowerTransformer.html) |
| `ends[]` | [`PowerTransformerEnd`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/PowerTransformerEnd.html) |
| `feeders[]` | [`Feeder`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/Feeder.html) |
| `windTurbines[]`, `windTurbineTypes[].ratedPowerKw` | [`WindGeneratingUnit`](https://modellen.netbeheernederland.nl/tc57cim/cim17/schema/class/WindGeneratingUnit.html), `GeneratingUnit.nominalP` |

Why this format:

- **Names from a standard, not our own.** They already have definitions, a person from the industry recognises them, and the substation of stage 2 has a place to go. The first version had our own shape, and its `strings` was misleading at once.
- **Plain JSON, not the CIM exchange format (RDF/XML).** That one is made for programs of different companies to exchange whole networks. Our only reader is our own frontend: it needs a generated typed client (ADR-0015), and we need a file a person can edit and review in git.
- **Nested where one thing belongs to another, an id where it only connects.** A busbar belongs to its voltage level, so it is inside. A transformer connects two levels and belongs to neither, so its ends name them. The same with a feeder and its busbar.
- **Only what a screen uses.** The CIM has far more attributes for each class; one is added when something reads it.

The price: a reader of the CIM must know our mapping, and an import from a real CGMES file would need a converter.

Where we differ, on purpose:

- **`windTurbines`, `ratedPowerKw`** keep the words of our glossary; the CIM name also covers a whole group of turbines.
- **The order of turbines on a feeder** is the order on the cable. The CIM `Feeder` only groups equipment and does not promise connectivity; there it would take a cable segment and connectivity nodes between every two turbines. We add them when something needs a single cable segment.
- **Ids are readable names** (`T1`, `WTG03`), unique in the whole station; the CIM identifies by `mRID`, usually a UUID.
- **Nothing that is not on our diagram yet:** breakers, disconnectors and bays come with the substation (stage 2), as `Bay` inside a voltage level. The CIM has the same place for them.

Not chosen: **IEC 61850-6 (SCL)**, the configuration language of substations. It has the same steps (substation, voltage level, bay, equipment) but its text is paid and most of it is about the communication of protection devices. It comes back with IEC 61850 (stage 7).

The module is not called `Station`: in our glossary that is the plant itself, which lives in the simulator. This is only what the SCADA has been told about it.

## Consequences

- A turbine added to the settings appears on every screen that reads the layout. The farm list of the simulator stays separate on purpose: it is the equipment, and a real SCADA cannot look into it.
- The layout and the tags are still two lists. The host compares them at start and logs a warning for each side; it does not stop, because a turbine without data must be shown as such, not hidden. A test compares them in the settings we ship.
- The id of a turbine is the device name in its tags, the part before the first dot.
- The single-line diagram of the substation (stage 2) is not regular; whether it needs coordinates from the server is decided then.
- `ETag` (ADR-0006) is left out: the answer is a few hundred bytes, asked once per page load.
- Verify: the endpoint lists eight turbines, 31.2 MW; a turbine renamed in the settings gives two warnings; one listed twice stops the start.

## Deviations

- 2026-12-23 — the first version, the same day and never used by a client, had its own shape: `strings` with turbines and nothing else. Changed to the CIM names at the developer's request before the frontend reads it.
- 2026-12-23 — First reader: the Overview, through `domain/station-layout`, loaded once at start. If that fails, the screen says why and the page has to be reloaded: no automatic retry, by the developer's decision. The Lab diagram still uses its constant.
- 2026-12-24 — `windTurbineTypes`: what the turbines of one type share is written once, and a turbine names its type. Rated power moved there; cut-in 3 and cut-out 25 m/s are the values of the Vestas V136-4.2 page (`docs/research/wind-turbine/notes.md`), used for both types like in the simulator. The list is our own addition, without a CIM class in the table above. The two wind speeds have no reader yet, an exception from "only what a screen uses": the rules of the Operations module will refer to them. Alarm limits do not belong here: these are data of the manufacturer, an alarm limit is chosen by the operator and lives in Operations (ADR-0013).
- 2026-12-24 — A turbine type has a `PowerCurve` (ADR-0040). The Operations module reads it and the cut-in and cut-out wind speeds in process; the curve is not in the REST contract.
