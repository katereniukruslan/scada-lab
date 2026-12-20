# 0030. Turbine model: power from an open reference table, restart hysteresis, turbine types in configuration

- Status: Accepted
- Date: 2026-12-19

## Context

The simulator's power curve (`simulator/ScadaLab.Simulator/Turbine/PowerCurve.cs`) is an ideal normalised cube between cut-in 3 m/s and rated 12 m/s, for one 3,600 kW turbine. The concept models a farm of 4 × 3.6 MW + 4 × 4.2 MW; ADR-0029 runs one turbine per process with per-instance configuration and scales to about 100 turbines. Research of 2026-12-19 (`docs/research/wind-turbine/notes.md`, "Datasheets of turbines in our class") found:

- **The cube is too low in the middle of the range.** The IEA Wind Task 37 3.4 MW reference turbine (open design, Apache-2.0, a computed steady-state table of 50 rows from 3 to 25 m/s) gives 45 % of rated power at 7.5 m/s and reaches rated power at 9.81 m/s; our cube gives 23 % at 7.5 m/s and reaches rated at 12 m/s. Modern low-wind rotors are large for their power, so they reach rated power earlier.
- **Real turbines have restart hysteresis after a high-wind stop.** Vestas V136-4.2 MW: cut-out 25 m/s, re cut-in 23 m/s (official product page). Our turbine restarts as soon as the wind drops below 25 m/s; this is listed in the concept's "Simplifications".
- **No open power curve of a real 3.6 or 4.2 MW product was found.** The V136-4.2 page gives cut-in, cut-out, re cut-in and power modes (3.6 MW "load optimised", 4.2 MW "power optimised") on one turbine, but no curve. The IEA table is a reference design, not a product.
- The same IEA table also has rotor speed and pitch per wind speed. They are for the later "rotor, pitch" step and are not decided here.

The question "how many turbine models do we need" has three parts: how many pieces of code (one turbine model or one per type), how many curve shapes (backed by data), and how many types the farm configuration ships.

Constraints: architecture rule 4 (configuration, not code), rule 2 (no invented zeros), "never invent domain facts" (`AGENTS.md`): every number must come from a cited source or be marked as our simplification.

## Options considered

**Power curve source**

1. **Keep the normalised cube, move rated speed to about 10 m/s** — one formula, no data file; still a shape we made up, and it says nothing about rotor speed or pitch later.
2. **Interpolate in the IEA 3.4 MW table, normalised to rated power, scaled per type** — a shape computed by a published aeroelastic design; one table serves all types; linear interpolation between 50 rows; the same rows later give rotor speed and pitch. A reference design rather than a product, and scaling by rated power keeps rated wind speed at 9.81 m/s for every type.
3. **Scale the IEA table by rotor area to a 136 m rotor (V136)** — physically closer for a bigger rotor, but the table stores electrical power already capped at 3,370 kW, so a 4.2 MW type cannot be derived from it without an aerodynamic model (Cp per tip speed ratio and pitch). Too much for this step.

**Number of turbine types**

1. **One type for the whole farm** — simplest; drops the 3.6 / 4.2 MW mix of the concept, so per-turbine rated power and percent of rated power never differ in the UI.
2. **Two types (3.6 MW, 4.2 MW) with one curve shape** — matches the concept and the V136 picture of one turbine in two power modes; needs no data we do not have.
3. **Two types with two different shapes (different rotors)** — more variety between turbines, but the second shape needs a second open table or a datasheet curve we have not found.

## Decision

- **One turbine model in code**, driven by a turbine type from configuration. A type is data: name, rated power, cut-in, cut-out, re cut-in, and a normalised power table (wind speed → fraction of rated power). Adding a type is a configuration change, not code.
- **Power from the IEA 3.4 MW reference table**, normalised to its rated 3,370 kW and multiplied by the type's rated power; linear interpolation between rows; 0 below the first row (3 m/s) and from cut-out. The table file carries its source and the Apache-2.0 notice.
- **Restart hysteresis:** after a stop at cut-out (25 m/s), the turbine stays stopped until the wind falls below re cut-in (23 m/s), values from the V136-4.2 page. This needs state, so it lives in the operating mode logic (the planned modes step), not in the pure power function.
- **Two types shipped:** `3.6 MW` and `4.2 MW`, same table, same cut-in, cut-out and re cut-in. Each turbine process picks its type through configuration (`Simulator__Turbine__Type`, ADR-0029). A second curve shape is added only when an open source for it is found (option 3 stays open).

## Consequences

- **Easier:** the curve is a cited, published shape instead of our formula; the 3.6 / 4.2 MW farm of the concept works without new code; a 100-turbine load profile is a list of type names; rotor speed and pitch for the next steps come from the same source.
- **Harder:**
  - Interpolation and table checks replace a four-branch formula: the table must be sorted by wind speed, fractions within 0…1, last row at or below cut-out. Checked at start (fail fast, like `IsValid` in the other options) and by tests.
  - Hysteresis makes power depend on history; tests drive the wind across 25 m/s and back through 24 and 22.9 m/s.
  - The stage 0 checks change: at 7.5 m/s the 3.6 MW type gives about 1,618.6 kW instead of 835.7 kW. `PowerCurveTests`, `docs/research/wind-turbine/notes.md` (section 3) and the concept's "Simplifications" change with the code.
- **Simplifications to record** (concept, "Simplifications"):
  - both types use the shape of a reference design, scaled by rated power, so both reach rated power at 9.81 m/s; real 3.6 and 4.2 MW machines would differ;
  - the stop decision compares the current wind with 25 m/s directly. TODO: real controllers decide on averaged wind over some window, and there may be a second, gust-based limit; neither value is in our sources yet;
  - 3 m/s is the first table row and the V136 cut-in; the NREL summary page of the IEA turbine says 4 m/s. TODO: check in the IEA report (NREL/TP-73492).
- **Verify:** `dotnet test` with table and hysteresis tests (expected values interpolated from the IEA table: 5 m/s → 474.4 kW and 7.5 m/s → 1,618.6 kW for 3.6 MW; 7.5 m/s → 1,888.3 kW for 4.2 MW; 10 m/s → rated for both); `mbpoll` against two turbine processes of different types reads values in the right ratio at the same seed.
- **Sources:** `docs/research/wind-turbine/sources.md` — [IEA 3.4-130-RWT], [Vestas V136-4.2], [NREL turbine-models IEA 3.4].

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.
