# 0036. Diagram engine: graph, layout and SVG in one library

- Status: Accepted
- Date: 2026-12-23, last changed 2026-12-25
- Amends: ADR-0008

## Context

The first diagram, the wind farm, was drawn with coordinates that did not know what they connect. At least two more are coming, the substation and the field network, and both ask the same question of a graph: what is reached from the source?

## Decision

Our own small library, `frontend/libs/mimic`, with dependencies in one direction, checked by lint:

```
svg/       draws the scheme, reports the selection   → scheme, topology   (Angular)
scheme/    where every element stands, validation    → topology           (plain TypeScript)
topology/  nodes, links, what is reached             → nothing            (plain TypeScript)
```

- **The engine knows no domain:** no tags, no kW. A pure function beside the diagram turns live data into statuses by id (`NodeStatus`, `LinkStatus`). A node without a status is drawn as unknown, never as normal.
- **Three answers, not two.** `reach()` gives `yes`, `no` or `unknown`. Behind a breaker with a `Bad` position the answer is `unknown`: drawing that part as dead would claim what nobody measured.
- **Colour marks only the cause;** what lies behind it is grey, with words.
- **Nodes and links can both block** (a breaker, a cut cable). A line ends at a port of a symbol and follows it.
- **The layout is made by hand:** operators remember a diagram by its places.
- **The engine selects, the screen acts.** The diagram never shows a wanted state, it changes when the data does. It is one Tab stop: arrows move, Enter selects, Escape clears.
- **The component draws, directives select.** The diagram owns what is selected; `MimicSelection` in its template changes it by mouse and keyboard and moves the focus; `MimicNode` makes a drawn node a button.
- **Symbols come from outside,** by kind, from `ui/symbols/`; the scheme gives every kind a cell (ADR-0037).

## Rejected

- **Extending the first diagram:** a second copy of the same graph and drawing for the next one.
- **JointJS, GoJS, Cytoscape.js:** editing and zoom for free, but their own model and look; this part is meant to be ours.

## Consequences

- A new diagram is a scheme, symbols and a function. The wind farm moved onto the engine without a change to it.
- What `reach` says is for display. Interlocks are rules on the server.
- Open: a source of switch port states for a live network diagram. Not now: zoom, an editor, Canvas.
