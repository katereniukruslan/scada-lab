# Architecture notes

A summary of decisions and techniques from discussions that did not fit into the concept. Formal decisions are in `docs/decisions/`.

## Data flow

The whole chain with diagrams, protocols per hop and open research: `docs/system-overview.md`.

```
Simulator (Modbus server) → adapter (polling, decoding) → TagValue (value, quality, time)
  → current value store (sequence) → SignalR deltas + REST snapshot → Angular (signals)
```

- The adapter is the only place that knows about registers, functions and word order (the anti-corruption layer of the Acquisition context).
- `TagValue` is the published language between contexts.
- One subscription per tag on the server, regardless of the number of clients.

## Endpoints by data life cycle

| Data | How it changes | How we serve it |
| --- | --- | --- |
| Plant layout (station-layout) | Almost never | REST, asked once per page load (ADR-0039) |
| Current values | Constantly | Snapshot with a sequence number + SignalR deltas (ADR-0006) |
| Alarms | On events | Snapshot of active alarms + events |
| Energy production, reports | Aggregates | REST with period parameters |

Do not build one big `GET /api/ui/dashboard`: the data changes at different rates and needs different caching.

## Realtime and heavy data (stages 1+)

Worth implementing and measuring (good topics to discuss):

- **Conflation:** on the server, send the latest value of a tag per interval, not every value; on the client, apply a batch once per frame with `requestAnimationFrame`.
- **Subscribe to what is visible:** the client tells the server which tags are on screen.
- **Backpressure:** a bounded `Channel<T>` with `DropOldest` between polling and broadcasting; a slow client does not slow down the others.
- **MessagePack** for SignalR instead of JSON at high volumes.
- **Angular:** zoneless + `OnPush` + a signal per tag; CDK virtual scroll for the tag table; a Web Worker for parsing/downsampling; Canvas/WebGL only for thousands of elements.
- **Trends:** a ring buffer on the client; min/max downsampling or LTTB for long periods.
- **Measurements:** a performance panel (source → screen latency, FPS, message size); load tests with NBomber or k6. NFR-04: 1,000 tags/s, latency < 2 s.

## Security

- Industrial protocols without authentication live only in internal networks (ADR-0005). The Purdue model and IEC 62443 zones — for reference.
- Control commands only through the SCADA server, with roles, interlocks and an audit log (NFR-05).
- BFF + HttpOnly cookie instead of tokens in localStorage (ADR-0010).
- The public demo is view-only (NFR-06). No secrets in the repository.
- EU: NIS2 covers the energy sector; protocol security (IEC 62351, TLS) is simplified in the first stages, and this is recorded in "Model simplifications".

## Testing

- Time through `TimeProvider`, `FakeTimeProvider` in tests (`Microsoft.Extensions.TimeProvider.Testing`).
- Pure functions for decoding and quality rules — unit tests without a network.
- An integration test against the simulator's real Modbus server.
- For protocols — reference frames (hex) from Wireshark captures in `docs/research/*/captures/`.

## Ideas for later

- A C# protocol parser compiled to WebAssembly, to dissect frames right in the browser in replay mode.
- Raspberry Pi 5 / Revolution Pi as an edge device; USB-RS485 + a real meter with Modbus RTU.
- A "System status" screen (adapter connections, last poll, service versions) — inspired by Ignition Architecture.
