# 0037. Stable layout: the parent gives the places, the child fills its own

- Status: Accepted
- Date: 2026-12-23

## Context

The first look at the finished screens (developer, 2026-12-23) found content that moves: the theme switch jumps when `Connecting…` becomes `Connected`; a loading card stands where the diagram or the table comes a moment later; "not live" and "no answer from the gateway" push the data down; a tile grows with its reason. The turbine stands off-centre in its selection frame. On an operator's screen this is more than untidy: people find a value by its place, and a button that moves under the pointer is pressed by mistake.

The cause is one: markup depended on data, and components decided about their own outer size, margins and rows. The same notice block was copied into four screens.

## Options considered

1. **Fix each place** — quick; the next screen does it again.
2. **Each component reserves its own room** (a minimum height, an empty line) — no shared component needed; but a component does not know where it stands, so rows of neighbours do not line up and sizes repeat.
3. **Places come from above** — the parent defines tracks, the child fills them. More thought per container; one rule for every level.

## Decision

Option 3. **Structure decides where things are, and it is set from above. Data changes the content of a place, not its size or position.**

| Level | Gives the places for |
| --- | --- |
| Shell (`layout/main/shell`) | product, theme, connection, clock (widths are `--hmi-shell-*` tokens); the title, the screen |
| Frame (`pattern/telemetry`, `<hmi-telemetry-frame>`) | the status line, the content |
| Screen or section | its columns, the rows of its tiles, the columns of its table |
| Component | only its own content |
| Scheme → cell → symbol (`libs/mimic`) | the scheme gives a kind its cell, the engine draws the frame inside it, the symbol fills it |

- **A component sets no outer margin** and does not know its outer size. Stylelint rejects `margin` on `:host`.
- **Nested rows come through `subgrid`**: the list of tiles owns the rows name, value, reason; the tile takes them.
- **The structure is there before the data.** The diagram and the table head are drawn at once. A value on its way is "…", which is not "No data" and never 0. Nothing is drawn whose number is unknown: tiles and table rows appear when the SCADA has named them, below everything else.
- **One status line per screen**, always present: error, loading, not live, or a silent source; the first that explains the others. It is a live region that exists before its text, as screen readers need.
- **Symbols stand on the vertical axis of their cell**; the frame has the same distance on every side.

## Consequences

- `ui/loading`, `ui/error-message` and `pattern/telemetry/lost-sources` are gone; `ui/status-line` and the frame replace them in all four screens.
- An empty line under the title when all is well, and two lines in every tile for a reason that is rarely there. This is the price.
- Room is reserved for the longest text we have. A longer one still wraps and moves what is below: check the size when adding a text or a language.
- Text fonts are preloaded, so they do not swap after the first paint.
- **Verify:** `farm-diagram-screen.component.spec.ts` (the same elements before and after the first data), `telemetry-frame.component.spec.ts` (one line through every state), `pnpm lint:styles`. Tests do not see pixels: in Chrome DevTools, Performance, reload the page and look at CLS and the layout shifts.

## Deviations

- 2026-12-23 — The switch ring in the Gallery keeps its texts beside the symbols: its links leave upwards and downwards, a text under a symbol would lie on a cable.
