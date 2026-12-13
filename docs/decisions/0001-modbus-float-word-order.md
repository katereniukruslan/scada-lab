# 0001. Modbus float32 word order

- Status: Proposed (to be finished in stage 0, week 2)
- Date: 2026-12-12

## Context

Turbine power is a float32 that occupies two 16-bit holding registers (40001–40002). The Modbus spec defines big-endian byte order inside a register but does not define the order of the two registers. Real devices use both "ABCD" (high word first) and "CDAB" (low word first); getting it wrong produces plausible-looking garbage, not an error.

## Options considered

1. Hard-code one order in the SCADA server — simple, but breaks with the first real device that differs.
2. Make word order a per-tag configuration value; the simulator uses one documented order — slightly more code, matches how real SCADA systems are configured.

## Decision

TODO: confirm option 2. Simulator order: TODO (ABCD or CDAB). Config key: TODO (e.g. `WordOrder: HighWordFirst | LowWordFirst`).

## Consequences

- Decoder covered by unit tests for both orders with reference values (e.g. 3600.0f, 0.0f, -1.5f, NaN handling).
- `docs/modbus-map.md` states the simulator order.
- Verified with mbpoll (`-B` flag switches word order) and a Wireshark capture.
