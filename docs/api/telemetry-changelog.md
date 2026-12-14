# telemetry API changelog

Changes of the `telemetry` OpenAPI document (`scada/openapi/ScadaLab.Scada_telemetry.json`), the REST API of the Acquisition module. Versions follow ADR-0018: major breaks a client (including a new enum value), minor adds, patch changes only descriptions or examples. The version in C# is `TelemetryApi.Version`; it belongs to this document only, other modules have their own.

Newest first. An entry says what changes for a client, in terms of meaning.

# [1.0.0] - 2026-12-14

- `GET /api/v1/tags` returns the current value of every configured tag (`TagSnapshotResponse`): `version`, then `tags` ordered by name.
- A tag (`TagValueResponse`) always has all seven fields. `value` is `null` when there is no value, never `0`; after a lost link it keeps the last value read, and `quality` is `Bad` with `reason` `CommFailure`. `sourceTimestamp` and `receivedTimestamp` are UTC and `null` exactly when `value` is.
- `quality` is `Good`, `Uncertain` or `Bad`; `reason` is `None` exactly when `quality` is `Good`. Both travel as strings.
- `version` grows with every stored value and starts again when the server restarts. Stage 0 does not use it yet; it is there for the snapshot + deltas protocol (ADR-0006).
