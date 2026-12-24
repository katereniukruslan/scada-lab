# 0036. Diagram engine: graph, layout and SVG in one library

- Status: Accepted
- Date: 2026-12-23
- Amends: ADR-0008 (where tags are bound, what an unknown switch position means), ADR-0014 (`ui/mimic`), ADR-0021 (what may be a library)

## Context

ADR-0008 planned mimic diagrams as data with energised colouring by graph traversal. The first one, the wind farm, was drawn faster than that: the turbine, the transformer and the grid are separate fields of its layout, lines are coordinates that do not know what they connect, and the component takes `TagValue`s. A second diagram could not reuse it, and there are at least two to come: the 110/35 kV substation and the field network (rings of switches, ADR-0031).

Both ask the same question of a graph. Electrical: what is energised? Network: which turbines have a path to the SCADA? Only the rule "does it get through here" differs: an open breaker, a cut cable, a port in standby.

## Options considered

1. **Extend the wind farm diagram** with breakers, later write another for the network — quickest now; two implementations of the same graph and drawing.
2. **A diagram library** (JointJS, GoJS, Cytoscape.js and the like) — editing, routing and zoom for free; a dependency with its own model and look, while ADR-0008 wants our own symbols and the depth of this part is a portfolio goal.
3. **Our own small engine**, split into graph, layout and drawing — more work before the next visible result; every diagram after it is data plus symbols.

## Decision

Option 3, as the library `frontend/libs/mimic` (`@scadalab/mimic`). Dependencies point one way, checked by lint:

```
libs/mimic/src/
  svg/        draws the scheme, reports the selection     → scheme, topology   (Angular)
  scheme/     where every element stands, its validation  → topology           (plain TypeScript)
  topology/   nodes, links, what is reached from where    → nothing            (plain TypeScript)
```

- **The engine knows no domain.** Not tags, not kW, not RSTP. The screen's binding, a pure function in `pattern/`, turns live data into element states by id. `SchemeElement.tags` of the earlier plan is dropped.
- **Three answers, not two.** `reach(topology, sources, rules)` gives `yes`, `no` or `unknown` for every node and link. Behind a breaker whose position is `Bad` the answer is `unknown`. The earlier plan, "do not pass through it", would draw that part as dead, which nobody has measured: dangerous to believe (the same thought as "missing data is not 0", ADR-0002).
- **Nodes and links can both block:** a breaker is a node, a cut cable is a link. A blocking element is itself still reached: the near side of an open breaker is live.
- **An end of a link may name a port** (`sw01:eth2`). Symbols say where their ports are, so a line follows its element when it moves; only bends are written by hand.
- **Symbols come from outside** (`kind → component`).
- **Layout by hand.** No automatic placement or routing: operators remember a diagram by its places.
- **The engine selects, the screen acts.** A click or Enter only sets `selected`; the panel beside the diagram offers the actions. The diagram never draws the wanted state, it changes when the live data does.
- **Why a library, after ADR-0021 moved the domain library back:** that one split a single domain between two places. The engine belongs to no domain and lives wholly in one place, and "imports nothing of the app" becomes a rule between projects.

Steps: 1. graph and scheme validation; 2. line geometry from ports; 3. the SVG component and symbols; 4. a switch ring in the Gallery, then the wind farm on the engine; 5. selection by mouse and keyboard, first used on `/lab/faults`.

Not now: zoom and pan (when a diagram does not fit), an editor, Canvas or WebGL (only if SVG is measured to be too slow).

## Consequences

- A new diagram is a scheme, symbols and a binding. The engine changes only for a new ability.
- The result of `reach` is for display. Interlocks stay rules in the server (concept, "Simplifications"; architecture rule 8).
- A live network diagram still needs a source of port states in the SCADA: open.
- The library has no build of its own: the app compiles its source through the alias, its specs run in `nx test hmi`.
- **Verify:** `reach.spec.ts` (line, ring, cut, unknown), `scheme-problems.spec.ts`; the ring and the wind farm on one engine without a change to it (step 4).

## Deviations

- 2026-12-23 — All five steps are done.
- 2026-12-23 — Step 2 adds what the decision left open, a line that joins a busbar. A port is a point of the symbol or a rail, the whole `length` of the node; on a rail the line joins at the place nearest to its next point. Ports are data (`SymbolPorts`) apart from the symbol components, so geometry and validation stay plain TypeScript.
- 2026-12-23 — Step 3, `<hmi-mimic [scheme] [symbols] [states] [label]>`. States come in words (`NodeState`: condition, lines, level, label), so symbols know no tags either. A node without a state is drawn as "state unknown", never as normal; a link without one is a plain line. A scheme that is not valid throws while rendering, with every problem named: schemes are constants for now, a loaded one will need an error message on the screen. The switch ring came to the Gallery in this step, not in step 4; its symbols live there until a real network screen needs them.
- 2026-12-23 — Step 4: the wind farm is a scheme, five symbols and a binding in `pattern/mimic`; its own drawing is deleted. The engine was not changed for it, and the lines come out at the old hand-written coordinates (`farm-states.spec.ts`). The names of the strings are nodes of kind `caption`: a text needs no ability of its own.
- 2026-12-23 — After the first look at the ring (developer): one unknown cable coloured four elements behind it, and the standby port looked broken. Now colour marks only the cause; what is behind it has the condition `affected`, grey, with its outline and words. A link closed on purpose gets a bar and a caption, the cross is left for a broken one. The engine was changed for this.
- 2026-12-23 — Step 5: what may be selected is an input of `<hmi-mimic>` (`selectable`, ids), not a flag in the scheme: the operator's and the Lab's screen share one scheme, and only the Lab's selects. The diagram is one Tab stop, the arrow keys go to the nearest element that way, Enter or Space selects, a second press or Escape clears. `SymbolDefinition.box` is the area that takes the click. On `/lab/faults` the selection is also a list, so the controls work when the SCADA, and with it the diagram, is down.
- 2026-12-23 — `SymbolDefinition.box` of step 5 is replaced by `Scheme.cells` (ADR-0037): the scheme gives a kind its cell, the engine draws the frame inside it, always centred on the node, and the symbol gets the cell as an input. `schemeProblems` finds a cell that sticks out of the scheme.
- 2026-12-24 — The symbols of the farm diagram live in `ui/symbols/`, one component per kind (`grid`, `transformer`, `busbar`, `caption`, `turbine`), by the developer's decision: they are the basic kit and know no data. Each is exported with its ports, which follow from its shape; only the turbine takes its port from the cell of the scheme. In the Gallery the network switch is `NetworkSwitchSymbol`: in a substation "switch" means a switching device. The folder has its own `index.ts`: exported through `ui/index.ts`, the symbols added 5 kB to the startup bundle.
- 2026-12-24 — What a diagram shows is called status, not state: `NodeStatus`, `LinkStatus`, `MimicStatuses`, the input `[statuses]`. The engine stores nothing, and in the glossary "status" is the word for display. The contract of a symbol is a file of its own, `mimic-symbol.ts`. Entries above keep the old names.
- 2026-12-24 — `NodeStatus` has optional `zones`: parts of the level, 0 to 1, one of them active. The turbine symbol draws them behind its load bar, without a pointer: the end of the load is the pointer, and what is left of the zones to its right is the power that is missing. The load itself takes the colour of a warning or critical zone. While something is selected the diagram steps back: a darker background behind the symbols, the selected frame keeps the light one, a click beside the symbols or Escape clears the selection. No symbol is faded, a fault elsewhere must stay as visible as before. The height of the diagram can be limited by the CSS variable `--mimic-max-height`; it scales, it is not cut.
