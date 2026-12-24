# 0003. Modbus library: FluentModbus

- Status: Accepted
- Date: 2026-12-13

## Context

The simulator is a Modbus server, the SCADA a client. What matters is behaviour on failure, because the quality rules depend on it (ADR-0002). The documentation does not say, so both candidates were tried in a throwaway project (`docs/research/modbus/notes.md`, section 6).

## Decision

FluentModbus 5.3.2 (MIT) for both. It honours a 1 s timeout, takes a `CancellationToken`, and its server can reject an address outside the map with exception 02 (`RequestValidator`).

| Rejected | Why |
| --- | --- |
| NModbus 3.0.83 | No cancellation; its default retries turned a 1 s timeout into about 4.9 s; no way found to answer exception 02 |
| Our own client | About a week of byte handling; it waits for the Modbus inspector |

## Consequences

- **The adapter owns reconnecting:** neither library does it, and after a timeout the client object must be created anew.
- **Word order is always explicit:** the client connects as big-endian and our decoder applies the order of the tag (ADR-0001). The library's default is little-endian.
- The simulator registers Unit ID 1; a request for another unit gets no answer, so the SCADA sees a lost link (S-06).
- The library is visible only inside its adapter (ADR-0013), so replacing it is local. Revisit if it stops being maintained.
