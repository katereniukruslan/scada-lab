# 0003. Modbus library: FluentModbus

- Status: Accepted
- Date: 2026-12-13

## Context

Modbus TCP is needed in two places: the simulator is a **server** (listens on a port, serves registers, answers bad requests with an exception) and the SCADA is a **client** (polls, parses responses and exceptions, hands raw registers to the decoder). The library lives only inside the Acquisition adapter and the simulator (ADR-0013), so replacing it later touches one project each.

What matters to us is not how a library builds frames, but how it behaves on failures, because the quality rules depend on it (architecture rules 2 and 7, ADR-0002):

- can a request time out exactly as configured and be cancelled (`CancellationToken`, `TimeProvider`);
- what the client does when the connection breaks and comes back;
- what the server answers for an address outside the register map — exception 02 or zeros;
- which Unit Identifier the server accepts;
- how 32-bit word order is configured (ADR-0001).

The documentation of either library does not answer most of these questions, so both were tested in a throwaway .NET 10 project outside the repository, with `mbpoll` and with each library's own client (2026-12-13). Details: `docs/research/modbus/notes.md`, section 6.

## Options considered

1. **FluentModbus 5.3.2** (MIT, .NET Standard 2.0/2.1, last release 2025-03).
   - Pros:
     - async methods take a `CancellationToken`;
     - `ReadTimeout` is honoured: 1,000 ms gave a `TimeoutException` after ~1 s;
     - `RequestValidator` (`Func<byte, ModbusFunctionCode, ushort, ushort, ModbusExceptionCode>`) lets the server reject addresses outside the map with `IllegalDataAddress`;
     - word-order helpers (`SetBigEndian<T>`, `ModbusEndianness`);
     - Unit ID set with `AddUnit(1)`.
   - Cons:
     - by default the server answers zeros outside the map (65,536-register buffer) and accepts only unit 0;
     - the client defaults to little-endian;
     - after a timeout the client object is disposed and must be recreated;
     - no automatic reconnect;
     - extra dependencies (`System.IO.Ports`, `Microsoft.Extensions.Logging.Abstractions`);
     - older last release.
2. **NModbus 3.0.83** (MIT, .NET 6 / .NET Standard, updated 2026-04; fork of the quiet NModbus4).
   - Pros:
     - no dependencies;
     - more recent release;
     - widely used (3.1 M downloads).
   - Cons:
     - no `CancellationToken`;
     - `Retries = 3` by default turned a 1 s timeout into ~4.9 s;
     - the server answers zeros outside the map, and we found no hook to return exception 02;
     - no automatic reconnect;
     - word order is assembled by hand.
3. **Own minimal client** (function 03 + exception parsing) with a library server in the simulator.
   - Pros: full control, teaches the frame.
   - Cons:
     - about a week of work on byte handling, which the depth-by-need rule (`docs/concept/03-domain-learning-plan.md`) puts off until the Modbus inspector (LAB-02, stage 1);
     - one more source of bugs.

## Decision

FluentModbus for both the simulator and the SCADA adapter. It supports cancellation and honest timeouts (rule 7), and the server can be made to behave like a real device: exception 02 outside the map and Unit ID 1 as in `docs/modbus-map.md`.

## Consequences

- **The adapter owns reconnecting.** Neither library reconnects by itself. On any failure the adapter marks tags `Bad`, recreates the client and retries on the poll period (scenario S-02). This also covers recreating the client after a timeout.
- **Word order is always explicit.** The client connects with `ModbusEndianness.BigEndian`; per-tag word order (ADR-0001) is applied by our decoder, not left to library defaults.
- **The simulator rejects addresses outside the map** through `RequestValidator` → exception 02 (scenario S-04), and registers Unit ID 1 with `AddUnit(1)`. With unit 1 registered, a request for another Unit ID gets no answer, so the client times out and the SCADA sees it as a lost link (scenario S-06). Without `AddUnit` the server accepts only unit 0 and closes the connection for others.
- **The simulator writes registers with the helpers** (`SetBigEndian<T>`): the server buffer holds raw big-endian bytes, and writing `short` values directly gives swapped bytes (seen in the experiment).
- **The library stays inside the adapter**: referenced with `PrivateAssets` per ADR-0013; the working value is checked with this real package when the simulator project is created (stage 0, week 1).
- Protocol code cites the spec section it implements (`[APP 7]`, `[TCP 4.4.1.2]`), see `CLAUDE.md`, "Conventions".
- **Revisit** if FluentModbus stops being maintained or does not work on .NET 10 in CI; the adapter boundary keeps the switch to NModbus or an own client local.
- **How to verify:**
  - `mbpoll` per `docs/modbus-map.md`;
  - scenarios S-02, S-04, S-05, S-06 in `docs/lab/scenarios.md`;
  - the integration test against the simulator's real Modbus server.

Sources: [FluentModbus documentation](https://apollo3zehn.github.io/FluentModbus/), [FluentModbus on NuGet](https://www.nuget.org/packages/FluentModbus), [NModbus](https://github.com/NModbus/NModbus), [NModbus on NuGet](https://www.nuget.org/packages/NModbus); [APP 7], [TCP 4.2], [TCP 4.4.1.2] (`docs/research/modbus/sources.md`).
