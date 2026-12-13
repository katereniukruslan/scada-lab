# 0001. Modbus float32 word order

- Status: Accepted
- Date: 2026-12-12, accepted 2026-12-13

## Context

Turbine power is a float32 that occupies two 16-bit holding registers (40001–40002). The Modbus spec defines big-endian byte order inside a register but does not define the order of the two registers. Real devices use both "ABCD" (high word first) and "CDAB" (low word first); getting it wrong produces plausible-looking garbage, not an error.

## Options considered

1. Hard-code one order in the SCADA server — simple, but breaks with the first real device that differs.
2. Make word order a per-tag configuration value; the simulator uses one documented order — slightly more code, matches how real SCADA systems are configured.

## Decision

Option 2: word order is a setting of each point binding.

- Config key `WordOrder` with the values `HighWordFirst` (ABCD: the register with the lower address holds the high word) and `LowWordFirst` (CDAB, "word swap"). The names say what they mean without the letter convention; ABCD and CDAB are kept in the XML comments to match device manuals and `mbpoll`.
- The simulator uses `HighWordFirst`: 3600.0 is `0x4561 0x0000` (`docs/modbus-map.md`).
- The decoder (`scada/ScadaLab.Acquisition/Modbus/Float32Decoder.cs`) is a pure function: two registers and the order in, a float out, no rounding.
- NaN and infinity pass through the decoder unchanged. Whether such a value is trusted is a data quality rule (ADR-0002); turning it into 0 in the decoder would hide a device problem behind a plausible number. Some devices are said to use NaN as "value not available" — to verify with public register maps (`docs/research/inverters-meters/`).
- Byte-swapped orders (BADC, DCBA), offered by some clients, are not supported until a device needs them: one more enum value and its tests.

## Consequences

- Decoder covered by unit tests for both orders with reference values: 3600.0 in both orders, the captured 1026.455 kW and its wrong-order reading, 0, −1.5, NaN, +∞, −0.
- `docs/modbus-map.md` states the simulator order.
- Verified with mbpoll (`-B` flag switches word order) and a Wireshark capture.
