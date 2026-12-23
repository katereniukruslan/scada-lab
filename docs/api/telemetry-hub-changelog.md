# telemetry hub changelog

The SignalR hub of the Acquisition module at `/hubs/telemetry`: live tag changes. A contract of its own, not part of the OpenAPI document (ADR-0018, Deviations 2026-12-14), so this file also describes the messages; the frontend parser is written by hand from it (ADR-0015). Versions follow the semver rules of ADR-0018. The version in C# is `TelemetryHub.Version`; it belongs to the hub only, the REST API (`telemetry-changelog.md`) has its own.

Newest first. An entry says what changes for a client, in terms of meaning.

## Messages

Protocol: SignalR JSON hub protocol over WebSocket. `scripts/hub-watch.mjs` shows it without a frontend.

### `TagChanged` (server → client)

One tag changed: its value, quality or reason (report by exception, ADR-0006). One argument:

```json
{
  "sequence": 12,
  "tag": {
    "name": "WTG01.ActivePower",
    "value": 964.3673706054688,
    "unit": "kW",
    "source": "WTG01",
    "quality": "Good",
    "reason": "None",
    "sourceTimestamp": "2026-12-14T11:53:53.2706636+00:00",
    "receivedTimestamp": "2026-12-14T11:53:53.2706636+00:00"
  }
}
```

- `sequence` — the number of this change, the same counter as `sequence` in `GET /api/v1/tags`. Apply a change only if its sequence is greater than the snapshot's (ADR-0006). Not a contract version.
- `tag` — the same shape as an item of `tags` in `GET /api/v1/tags` (`TagValueResponse`): the same rules for `null`, quality, reason and timestamps. A change of that shape changes both contracts and both versions.

Clients call nothing on the hub.

# [2.1.0] - 2026-12-23

- `tag` has a new field **`source`**: the configured name of the data source the tag is read from, a device or a gateway with many devices behind it (ADR-0002, D9). Never empty, does not change while the server runs. When every tag of a source is `Bad` with `CommFailure`, the source itself is silent.

# [2.0.0] - 2026-12-22

- **Breaking:** `reason` has three new values. **`InternalError`**: the SCADA itself failed while reading or processing the tag, not the device or the link (ADR-0002, D7). **`DeviceUnreachable`**: the data source (a gateway) answers, but has no data from the device behind it. **`SourceError`**: the data source answers and reports another problem with the value; its code is in the server log. With each of them `quality` is `Bad` and `value` keeps the last value read. A client that checks `reason` against a fixed list must add them.
- Two values mean less than before (ADR-0002, D8). `CommFailure`: the data source itself is silent; a device lost behind a gateway is `DeviceUnreachable` now. `ConfigError`: the source refuses the request; its other errors are `SourceError` now.

# [1.0.0] - 2026-12-14

- `TagChanged` with `sequence` and `tag`, sent to every connected client on every change.
