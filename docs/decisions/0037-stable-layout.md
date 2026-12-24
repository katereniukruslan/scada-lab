# 0037. Stable layout: the parent gives the places, the child fills its own

- Status: Accepted
- Date: 2026-12-23, last changed 2026-12-24

## Context

Content moved when data came: a button jumped when `Connecting…` became `Connected`, a warning pushed the table down, a tile grew with its reason. Operators find a value by its place, and a button that moves under the pointer is pressed by mistake.

## Decision

**Structure decides where things are, and it is set from above. Data changes the content of a place, not its size or position.**

- **Who gives the places:** the shell → the frame (`<hmi-screen-frame>`) → the screen → the component; on a diagram the scheme → the cell → the symbol.
- **A component sets no outer margin** (stylelint rejects `margin` on `:host`) and does not know its outer size. Nested rows come through `subgrid`.
- **The structure is there before the data.** A value on its way is "…", which is not "No data" and never 0. Tiles and rows appear when the SCADA has named them.
- **One status line per screen,** always present, at the bottom and in view while the content scrolls. It shows one message: error, loading, not live or a silent source.
- **Old values lose their main colour** (class `hmi-stale`) and keep the contrast of secondary text; the colours of quality do not fade.
- **Text must not push its neighbours:** words of one length for states in one place, a line of its own for a mark beside a number.

## Rejected

- **Fixing each place:** the next screen does it again.
- **Each component reserving its own room:** it does not know where it stands, so rows of neighbours do not line up.

## Consequences

- The price is an empty line when all is well, and room in every tile for a reason that is rarely there.
- Room is reserved for the longest text we have; check the size when adding a text or a language.
- Tests do not see pixels: look at the layout shifts in Chrome DevTools, Performance.
