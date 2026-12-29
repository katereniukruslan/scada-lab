# alarms hub changelog

The SignalR hub of the alarms at `/hubs/alarms`. A contract of its own, not part of the OpenAPI document (ADR-0018), so this file also describes the messages. The version in C# is `AlarmsHub.Version`.

## Messages

### `AlarmsChanged` (server → client)

The whole list after a change, to every client; there is nothing to subscribe to. One argument, the same shape as the answer of `GET /api/v1/alarms`:

```json
{
  "sequence": 12,
  "alarms": [
    {
      "id": "WTG05.OverPower",
      "subject": "WTG05",
      "condition": "AboveMaximum",
      "priority": "High",
      "state": "Unacknowledged",
      "number": 1,
      "raisedAt": "2026-12-27T12:13:46.123+00:00",
      "endedAt": null
    }
  ]
}
```

A new connection gets nothing until the next change: connect, then ask `GET /api/v1/alarms`, and keep the list with the greater `sequence`. After a reconnect start over: a restarted server counts from the beginning.

### `AlarmLogWritten` (server → client)

There are new lines in the log, to every client; no argument. It comes after they are in the file, so `GET /api/v1/alarms/log` finds them. That is up to a second after `AlarmsChanged`, and later while the disk refuses them. At most one a second. After a reconnect read the log again: a message may have been missed.

## Versions

# [1.1.0] - 2026-12-29

- `AlarmLogWritten`.

# [1.0.0] - 2026-12-27

- `AlarmsChanged`.
