# 0030. Turbine model: power from an open reference table, restart hysteresis, types in configuration

- Status: Accepted; restart hysteresis is not built yet
- Date: 2026-12-19

## Context

The first power curve was our own formula, a cube from 3 to 12 m/s, and too low in the middle: 23 % of rated power at 7.5 m/s, where the published IEA Wind Task 37 3.4 MW reference design gives 45 % and reaches rated power at 9.81 m/s. No open curve of a real 3.6 or 4.2 MW product was found.

## Decision

- **Power comes from the table of the IEA 3.4 MW reference turbine** (Apache-2.0), normalised to its 3,370 kW, multiplied by the rated power of the type, linear between rows. 0 below 3 m/s and from cut-out.
- **One model in code, types are data:** `3.6 MW` and `4.2 MW` share the table and differ in rated power. A new type is configuration (`Simulator__Turbine__Type`).
- **Restart hysteresis:** after a stop at 25 m/s a turbine restarts below 23 m/s (Vestas V136-4.2, product page). It needs state, so it belongs to the operating modes, the next step of the model.

| Rejected | Why |
| --- | --- |
| Keep the cube, move rated speed to 10 m/s | Still a shape we made up |
| Scale the table by rotor area | It holds electrical power already capped at rated; needs an aerodynamic model |
| A second curve shape for the second type | No open source for it |

## Consequences

- The table also has rotor speed and pitch for the later steps.
- Simplifications: both types reach rated power at 9.81 m/s, which real machines would not; the stop compares the current wind with 25 m/s, while real controllers average it over some window (not in our sources yet).
- Expected values for tests: 3.6 MW gives 474.4 kW at 5 m/s and 1,618.6 kW at 7.5 m/s; 4.2 MW gives 1,888.3 kW at 7.5 m/s.
- Sources: `docs/research/wind-turbine/sources.md`.
