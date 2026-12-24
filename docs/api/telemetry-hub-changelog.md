# telemetry hub changelog

The SignalR hub of the Acquisition module at `/hubs/telemetry`: live tag changes. A contract of its own, not part of the OpenAPI document (ADR-0018, Deviations 2026-12-14), so this file also describes the messages; the frontend parser is written by hand from it (ADR-0015). Versions follow the semver rules of ADR-0018. The version in C# is `TelemetryHub.Version`; it belongs to the hub only, the REST API (`telemetry-changelog.md`) has its own.

Newest first. An entry says what changes for a client, in terms of meaning.

## Messages

Protocol: SignalR JSON hub protocol over WebSocket. `scripts/hub-watch.mjs` shows it without a frontend.

### `TagsChanged` (server → client)

Tags changed: a value, quality or reason (report by exception, ADR-0006). The server collects the changes of 100 ms into one message (ADR-0038). One argument:

```json
{
  "topic": "all",
  "previous": 109,
  "sequence": 124,
  "changes": [
    {
      "name": "WTG01.ActivePower",
      "value": 964.3673706054688,
      "unit": "kW",
      "source": "TurbineGateway",
      "quality": "Good",
      "reason": "None",
      "sourceTimestamp": "2026-12-23T11:53:53.2706636+00:00",
      "receivedTimestamp": "2026-12-23T11:53:53.2706636+00:00"
    }
  ]
}
```

- `sequence` — the number of the last change in the message, the same counter as `sequence` in `GET /api/v1/tags`. Not a contract version.
- `topic` — the subscription the message belongs to. A client with several subscriptions keeps a state per topic.
- `previous` — the last sequence sent for this topic. The counter is common to all devices, so on the topic of one device the numbers have holes; `previous` tells such a hole from a lost message. With `current` as the sequence the client has:
  - `sequence` ≤ `current`: the client has it all already, drop the message;
  - `previous` ≤ `current` < `sequence`: apply the message. The two may overlap when the snapshot was taken inside the 100 ms; the values are absolute, so applying them is safe;
  - `previous` > `current`: changes were lost, request a new snapshot.
- `changes` — the changed tags as of `sequence`, each tag once: of several changes within the 100 ms only the last is sent, so there may be fewer items than numbers. Never empty. Each item has the same shape as an item of `tags` in `GET /api/v1/tags` (`TagValueResponse`): the same rules for `null`, quality, reason and timestamps. A change of that shape changes both contracts and both versions.

### `Subscribe(topic)`, `Unsubscribe(topic)` (client → server)

A topic is a device name (`WTG03`, the part of a tag name before the first dot) or `all`; case-sensitive. Without a subscription nothing comes. Order: connect → `Subscribe` → wait for the answer → `GET /api/v1/tags`, with `?device=` for a device → apply messages. A new connection has no subscriptions, so a client subscribes again after a reconnect. An empty topic is refused with an error. A device that does not exist is no error, it never sends; the snapshot answers 404 for it. `Unsubscribe` without a subscription is no error.

# [3.0.0] - 2026-12-23

- **Breaking:** `TagChanged` is gone, **`TagsChanged`** takes its place: one message with the changes of 100 ms, `{ previous, sequence, changes }` instead of `{ sequence, tag }`. A client that listens to `TagChanged` receives nothing and no error.
- **Breaking:** nothing is sent without a subscription. New methods `Subscribe(topic)` and `Unsubscribe(topic)`: the tags of one device, or `all`.
- A lost message is now recognised by `previous`, not by a `sequence` that is not the next number. Two changes of one tag within 100 ms arrive as one.

# [2.1.0] - 2026-12-23

- `tag` has a new field **`source`**: the configured name of the data source the tag is read from, a device or a gateway with many devices behind it (ADR-0002, D9). Never empty, does not change while the server runs. When every tag of a source is `Bad` with `CommFailure`, the source itself is silent.

# [2.0.0] - 2026-12-22

- **Breaking:** `reason` has three new values. **`InternalError`**: the SCADA itself failed while reading or processing the tag, not the device or the link (ADR-0002, D7). **`DeviceUnreachable`**: the data source (a gateway) answers, but has no data from the device behind it. **`SourceError`**: the data source answers and reports another problem with the value; its code is in the server log. With each of them `quality` is `Bad` and `value` keeps the last value read. A client that checks `reason` against a fixed list must add them.
- Two values mean less than before (ADR-0002, D8). `CommFailure`: the data source itself is silent; a device lost behind a gateway is `DeviceUnreachable` now. `ConfigError`: the source refuses the request; its other errors are `SourceError` now.

# [1.0.0] - 2026-12-14

- `TagChanged` with `sequence` and `tag`, sent to every connected client on every change.
