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

# [1.0.0] - 2026-12-14

- `TagChanged` with `sequence` and `tag`, sent to every connected client on every change.
