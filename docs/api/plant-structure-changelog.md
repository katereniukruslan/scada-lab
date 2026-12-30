# plant-structure API changelog

Changes of the `plant-structure` OpenAPI document (`scada/openapi/ScadaLab.Scada_plant-structure.json`), the REST API of the PlantStructure module (ADR-0039). Versions follow ADR-0018. The version in C# is `PlantStructureModule.Version`.

# [2.0.0] - 2026-12-30

- **Breaking:** `GET /api/v1/station-layout` is `GET /api/v1/plant-structure`; the document and its schema are renamed with it. The fields are the same.

# [1.1.0] - 2026-12-24

- A turbine type has a new field `maxPowerKw`, above `ratedPowerKw`: the most the turbine may give for a short time.

# [1.0.0] - 2026-12-23

- `GET /api/v1/station-layout`: the station and how it is connected. Names and hierarchy follow the CIM of IEC 61970 (mapping in ADR-0039). Does not change while the server runs.
- `substation` has `voltageLevels` (`nominalVoltageKv`, `busbarSections`) and `powerTransformers`; the `ends` of a transformer name the voltage levels it connects, the highest first.
- `feeders`: a feeder starts at `busbarSection` and lists its `windTurbines` in the order of the cable. Every feeder has a turbine. `type` is the id of one of the `windTurbineTypes`.
- `windTurbineTypes`: `ratedPowerKw` above 0, `cutInWindSpeedMs` above 0 and `cutOutWindSpeedMs` above it, both in m/s. Data of the manufacturer, not alarm limits. The id of a type is a name and may have a dot (`3.6MW`).
- Every `id` of equipment is unique in the whole station and has no dot. The id of a turbine is the device name in its tags: `WTG01` in `WTG01.ActivePower`.
- A turbine of the layout may have no tags, and a tag may belong to a device that is not in the layout.
