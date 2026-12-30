# 0008. Own SVG mimic diagrams, ISA-101 style

- Status: Accepted (implementation from stage 2)
- Date: 2026-12-12

## Context

Ready-made HMI widget libraries are mostly skeuomorphic gauges, which ISA-101 high-performance HMI discourages. The single-line diagram is also the core of the portfolio value.

## Decision

- Mimic diagrams are data (JSON from a cached `plant-structure` endpoint) rendered by Angular SVG symbol components (`g[hmi-breaker]` etc.).
- Symbol state is a pure function `(TagValue) → SymbolState` (incl. double-point position: on / off / intermediate / faulty, plus quality).
- Energized colouring is computed by graph traversal from sources (`computed()` over switch positions).
- ISA-101: grey in normal state, colour only for abnormal; quality via dashed outline / "?" marker; breaker position by shape (filled/hollow), not colour only.
- Control is never a direct click: select → confirm → execute, then wait for the position to change in telemetry.

## Consequences

- More frontend work than a widget library, but this is where frontend depth shows.
- FUXA is used as an independent Modbus client and as a reference, not as a base.

## Deviations

- 2026-12-23 — Amended by ADR-0036: the drawing becomes a library that knows no tags, and behind a breaker in an unknown position the energised state is "unknown", not "off".
- 2026-12-23 — The first diagram comes in stage 0 and is the wind farm, not the substation: its data (power and quality per turbine) is already collected. The layout is a constant in `pattern/mimic` (shared by the operator's and the Lab's screen), not a `plant-structure` endpoint; the symbol is there too, until a second diagram needs it. No breakers and no energised colouring: the SCADA has no switch positions yet, and the diagram must not show a position nobody measured.
- 2026-12-23 — Amended by ADR-0039: `plant-structure` says what there is and how it is connected, without coordinates; the frontend places a wind farm by a rule.
- 2026-12-23 — The operator's screen `/farm-diagram` is removed at the developer's request: it repeated the Overview, which now shows the turbines by feeder with an analog indicator (scale and pointer, `ui/analog-indicator`). The diagram itself stays in `pattern/mimic` for the Lab screen, with its constant.
- 2026-12-23 — The diagram moved from `pattern/mimic` to `feature/fault-injection/farm-diagram`: the Lab screen is its only user. It becomes shared again when a second screen needs it.
