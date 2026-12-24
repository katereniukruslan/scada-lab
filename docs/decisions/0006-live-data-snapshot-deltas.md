# 0006. Live data: snapshot + sequence + deltas

- Status: Accepted
- Date: 2026-12-12, last changed 2026-12-23

## Context

A client that connects or reconnects must not lose a change between loading the state and subscribing. IEC 104 solves the same problem with a general interrogation followed by spontaneous transmission.

## Decision

1. The client subscribes to the hub `/hubs/telemetry` and buffers what comes.
2. It asks for a snapshot, `GET /api/v1/tags` → values and `sequence`.
3. It applies the messages the snapshot does not contain yet and drops the older ones.
4. After a reconnect it starts over.

- **`sequence` numbers data changes** and rises under the same lock as the value, so a snapshot matches its number exactly. It is not a contract version (ADR-0018).
- **Report by exception:** a tag is published only when its value, quality or reason changes. Its timestamps are those of the read in which the value first appeared; that the link is alive is said by `Good`.
- **One message, many changes:** `TagsChanged { topic, previous, sequence, changes }` (ADR-0038). It is applied when `previous` ≤ the client's sequence < `sequence`. A greater `previous` is a gap: a new snapshot.
- **A message that fails the schema** is reported to the `ErrorHandler`, and the screen says so until the next connection. It does not end the stream: the last values would look live.
- **One hub per server module**, with its own contract, version and access. Cost: no common order across hubs, so events are ordered by their source time.
- REST and the hub are adapters on one port of Acquisition, `ITagValues`.

## Consequences

- Many changes per message matter: 10,000 changes over 10,000 tags took 7.2 s of work in the client one by one, 14 ms in batches of 1,000 (unit test runner).
- A replay is another source behind the same port.
- A deadband per tag is not there yet.
