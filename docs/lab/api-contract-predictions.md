# API contract predictions

The API is code-first (ADR-0015): C# endpoints and their response types are the source of truth, and ASP.NET Core generates the OpenAPI document into `scada/openapi/`. Before an endpoint is written, its expected contract is written here as an OpenAPI fragment. After the code, the generated document is compared with the prediction, and every difference is explained.

This is the scenario method (predict → run → explain, `docs/lab/scenarios.md`) applied to an API. The fragments below are predictions, not a second source of truth: nothing reads them, and they are never copied into `scada/openapi/`.

Idea borrowed from a private design-first reference project (ideas only): a contract is mostly its meaning, so fields carry a `description` of when they are absent or `null`, and schemas carry an `example`.

## Decisions behind the contract

Approved 2026-12-14.

| # | Decision | Reason |
| --- | --- | --- |
| D1 | Separate response types, not `TagValue` itself | `TagValue` is the module's published language, with invariants; the JSON shape is a contract with the browser. They change for different reasons: snapshot + deltas in stage 1 (ADR-0006), raw registers for the Lab value trace (LAB-01) |
| D2 | `version` is a real counter: `TagStore` increments it on every write | Cheap now, and the snapshot + deltas protocol of stage 1 needs no contract change (ADR-0006) |
| D3 | Enums are strings (`"Good"`) | Readable in DevTools, and reordering an enum in C# does not change their meaning |
| D4 | The endpoint lives in the Acquisition module: a public `MapTelemetry()`, a group under `/api/v1` with the OpenAPI tag `Telemetry` | ADR-0013 (the host wires modules with one call), ADR-0015 (one tag and one document per module) |
| D5 | Names end in `Response`: `TagSnapshotResponse`, `TagValueResponse` | The name differs from the domain `TagValue` in C# and from the model `TagValue` in Angular, so the mapping `TagValueResponse → TagValue` reads one way. SignalR messages get their own type (a delta carries a `version`, ADR-0006), so the REST suffix does not leak into them |

## GET /api/v1/tags

Status: generated 2026-12-14 and compared; results in the table below.

```yaml
openapi: 3.1.0                      # .NET 10 default — to verify
info:
  title: ScadaLab.Scada | telemetry
  version: 1.0.0                    # the module's contract version (ADR-0018)
paths:
  /api/v1/tags:
    get:
      tags: [Telemetry]
      operationId: GetTags
      summary: Current values of all tags with quality and timestamps.
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TagSnapshotResponse'
components:
  schemas:
    TagSnapshotResponse:
      type: object
      description: The current value of every configured tag.
      required: [version, tags]
      properties:
        version:
          type: integer
          format: int64
          description: >-
            Grows with every stored tag value. A SignalR update with a version not greater
            than this one is already included in the snapshot (ADR-0006). Starts again
            when the server restarts.
        tags:
          type: array
          items:
            $ref: '#/components/schemas/TagValueResponse'
      example:
        version: 1542
        tags:
          - name: WTG01.ActivePower
            value: 1026.455
            unit: kW
            quality: Good
            reason: None
            sourceTimestamp: '2026-12-14T10:01:26.123Z'
            receivedTimestamp: '2026-12-14T10:01:26.123Z'
    TagValueResponse:
      type: object
      description: A tag value with its quality and timestamps (ADR-0002).
      required: [name, value, unit, quality, reason, sourceTimestamp, receivedTimestamp]
      properties:
        name:
          type: string
          description: The tag name, e.g. WTG01.ActivePower.
        value:
          type: [number, 'null']
          format: double
          description: >-
            null when there is no value, never 0. A Bad value after a lost link keeps the
            last value read; quality says it cannot be trusted.
        unit:
          type: string
          description: The engineering unit, e.g. kW.
        quality:
          $ref: '#/components/schemas/DataQuality'
        reason:
          $ref: '#/components/schemas/QualityReason'
        sourceTimestamp:
          type: [string, 'null']
          format: date-time
          description: >-
            When the device measured the value; for Modbus, when the response arrived.
            UTC. null exactly when value is null.
        receivedTimestamp:
          type: [string, 'null']
          format: date-time
          description: When the server received the value. UTC. null exactly when value is null.
    DataQuality:
      type: string
      enum: [Good, Uncertain, Bad]
    QualityReason:
      type: string
      description: Why the value is not Good; None exactly when quality is Good.
      enum: [None, NoDataYet, CommFailure, ConfigError, InvalidValue, DeviceStale]
```

### Where the generated document may differ (all to verify)

| # | Prediction | Why it may differ | Result |
| --- | --- | --- | --- |
| P1 | `openapi: 3.1.0` | The .NET 10 default version of the document | Close: `3.1.1`, a patch version of 3.1. `info.version` is `1.0.0` by default; ADR-0018 sets it from the module |
| P2 | `value` and `version` are numbers | ASP.NET Core's web JSON defaults allow reading numbers from strings; the generator may describe them as `[number, string]` with a `pattern` | Differs, as predicted: `[integer, string]` and `[null, number, string]` with a `pattern`. Fixed in the host: `NumberHandling = Strict` for every API; now `integer` and `[null, number]` |
| P3 | Enums are string `enum`s | Without a string enum converter they are serialised, and described, as `0, 1, 2` | Matches, with the string enum converter in the host. The enum schemas list the values but have no `type: string` |
| P4 | Nullable fields are in `required` | The generator may leave nullable properties out of `required`; in TS that turns `value: number \| null` into `value?: number \| null` | Matches: all seven fields are `required`, the nullable ones as `[null, …]` |
| P5 | `description` comes from XML comments on the response types | XML comment support in the .NET 10 generator and how it is switched on | Differs: no `description` yet. The XML comments on the response types are not read without extra setup; open |
| P6 | `example` is present | Probably not generated from code; we may decide not to need it | Differs, as expected: no `example` |
| P7 | The document is YAML, written at build time | ADR-0015 leaves YAML and build-time generation to verify | Differs: build-time generation works, but the document is JSON (no format option) and the file is `ScadaLab.Scada_telemetry.json` (ADR-0015, Deviations) |

`Result` is filled in after the generation step: "matches", or what differs and why.

### Found in the live response, not predicted

- Timestamps end in `+00:00`, not `Z`: `System.Text.Json` writes a `DateTimeOffset` with its offset. Both are ISO 8601 UTC, and `new Date()` reads both; the example above is still valid.
- `value` is `1026.455078125`, not `1026.455`: the device sends a float32 (ADR-0001), and widening it to `double` shows every digit the float32 really holds. Rounding is a display decision for the UI, not for the API.
