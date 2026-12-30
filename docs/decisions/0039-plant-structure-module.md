# 0039. Plant structure: the server says what the plant consists of

- Status: Accepted
- Date: 2026-12-23, last changed 2026-12-30

## Context

The turbines were listed in four places, and rated power existed for the HMI only as a constant in the frontend. A ninth turbine would have appeared on Overview but not on the diagram.

## Decision

A module `ScadaLab.PlantStructure` with `GET /api/v1/plant-structure`. The data comes from the section `PlantStructure` of the SCADA settings, checked at start.

- **What there is and how it is connected, no coordinates.** The frontend places it: a wind farm is regular enough for a rule.
- **Names from the CIM of IEC 61970,** the model grid operators exchange networks in: `substation`, `voltageLevels`, `busbarSections`, `powerTransformers` with `ends`, `feeders` ([class documentation](https://modellen.netbeheernederland.nl/tc57cim/cim17/)). They have definitions, people from the industry know them, and the substation of stage 2 has a place to go. The first version had names of our own, and `strings` was misleading at once.
- **Plain JSON, not the CIM exchange format** (RDF/XML): our only reader is our own frontend, and a person edits the file.
- **Nested where a thing belongs, an id where it only connects.**
- **Only what something uses.**
- **Not "layout":** at a substation that is an arrangement with coordinates. The module was `StationLayout` until 2026-12-30.

Where we differ on purpose: `windTurbines` and `ratedPowerKw` are words of our glossary; the order on a feeder is the order on the cable, which the CIM would express with cable segments; ids are readable names, not UUIDs; what turbines of one type share is written once, in `windTurbineTypes`.

## Rejected

- **A drawing with coordinates:** somebody must place every turbine by hand, on a server that then knows the size of a symbol.
- **In Acquisition:** reports and alarms would depend on it for a list of turbines.
- **IEC 61850-6 (SCL):** paid, and mostly about the communication of protection devices.

## Consequences

- The structure and the tags are still two lists. The host compares them at start and logs a warning; it does not stop, because a turbine without data must be shown as such.
- The farm list of the simulator stays separate: it is the equipment, and a real SCADA cannot look into it.
- The id of a turbine is the part of its tag names before the first dot.
- The Lab diagram still uses its constant. Alarm limits do not belong here: the operator chooses them (Operations).
