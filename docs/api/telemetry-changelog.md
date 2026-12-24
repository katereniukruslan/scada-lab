# telemetry API changelog

Changes of the `telemetry` OpenAPI document (`scada/openapi/ScadaLab.Scada_telemetry.json`), the REST API of the Acquisition module. Versions follow ADR-0018: major breaks a client (including a new enum value), minor adds, patch changes only descriptions or examples. The version in C# is `TelemetryApi.Version`; it belongs to this document only, other modules have their own.

Newest first. An entry says what changes for a client, in terms of meaning.

# [3.2.0] - 2026-12-23

- `GET /api/v1/tags` takes an optional **`device`**: only the tags of that device, e.g. `?device=WTG03`. Case-sensitive; a device without tags is answered with 404 and problem details, not with an empty list. `sequence` is still the number of the last change of any tag. The same selection as a topic of the telemetry hub.

# [3.1.0] - 2026-12-23

- `tag` has a new field **`source`**: the configured name of the data source the tag is read from, a device or a gateway with many devices behind it (ADR-0002, D9). Never empty, does not change while the server runs. When every tag of a source is `Bad` with `CommFailure`, the source itself is silent.

# [3.0.0] - 2026-12-22

- **Breaking:** `reason` has three new values. **`InternalError`**: the SCADA itself failed while reading or processing the tag, not the device or the link (ADR-0002, D7). **`DeviceUnreachable`**: the data source (a gateway) answers, but has no data from the device behind it. **`SourceError`**: the data source answers and reports another problem with the value; its code is in the server log. With each of them `quality` is `Bad` and `value` keeps the last value read. A client that checks `reason` against a fixed list must add them.
- Two values mean less than before (ADR-0002, D8). `CommFailure`: the data source itself is silent; a device lost behind a gateway is `DeviceUnreachable` now. `ConfigError`: the source refuses the request; its other errors are `SourceError` now.

# [2.0.0] - 2026-12-14

- **Breaking:** `version` in `GET /api/v1/tags` is renamed **`sequence`**. It numbers data changes; "version" is kept for contract versions like this one (ADR-0018). Read `sequence` instead of `version`.
- Report by exception (ADR-0006): `sequence` grows by one only when a tag's value, quality or reason changes, not on every read. A tag read again with the same value and quality is not a change: its timestamps stay those of the read in which the value first appeared, so they say since when the value is what it is. Freshness is shown by `quality`: `Good` means the link is alive.
- `sequence` is the same counter as in the messages of the telemetry hub (`docs/api/telemetry-hub-changelog.md`).

# [1.0.0] - 2026-12-14

- `GET /api/v1/tags` returns the current value of every configured tag (`TagSnapshotResponse`): `version`, then `tags` ordered by name.
- A tag (`TagValueResponse`) always has all seven fields. `value` is `null` when there is no value, never `0`; after a lost link it keeps the last value read, and `quality` is `Bad` with `reason` `CommFailure`. `sourceTimestamp` and `receivedTimestamp` are UTC and `null` exactly when `value` is.
- `quality` is `Good`, `Uncertain` or `Bad`; `reason` is `None` exactly when `quality` is `Good`. Both travel as strings.
- `version` grows with every stored value and starts again when the server restarts. Stage 0 does not use it yet; it is there for the snapshot + deltas protocol (ADR-0006).
