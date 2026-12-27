# 0023. HMI shell: header, navigation by category; the tag table is Diagnostics

- Status: Accepted
- Date: 2026-12-14, last changed 2026-12-27

## Context

Every screen needs one frame. The concept has two layers, Operations and Lab, and the documents disagreed about where the tag table belongs.

## Decision

- **Header:** what an operator must see from any screen. Now: product and plant, the link to the SCADA (the worst of the open channels), theme, clock. With their features: alarms by priority, the count of substituted values, Learning mode, user and role.
- **Menu by category:** Operations (ISA-101 levels 1–3), Diagnostics (level 4), Lab, System. It is built from the route config (`describeScreen`), so **an item appears together with its screen**: a dead entry is a false promise.
- **The shell renders the screen title** as the only `<h1>`, with the path above it (`Diagnostics › Tags`). A screen has no header of its own.
- **The tag table is Diagnostics,** part of the product: engineers use it with or without the Lab.
- **Every time on screen is the local time of the workstation** and says its zone, so a value agrees with the clock in the header; contracts and storage stay UTC. PSE converts its UTC data for display the same way (`docs/research/hmi-alarms/`). Set once, `time` in `provideDisplay`; components format times through `TIME_DISPLAY` and know neither zone nor format.
- **Link status:** a dot, green and filled only when live, always with a word. Green says "connected" here and never "a normal value".
- **"Screen", not "page",** in names: ISA-101 speaks of displays.
- **Control-room monitor first;** a phone gets the overview and alarms.

From general to specific, along ISA-101:

| Screen | Content | State |
| --- | --- | --- |
| Overview | A tile per turbine; only a deviation stands out | Done |
| Turbine | All tags of one turbine by meaning, state and faults on top | Next |
| Tags | Filter by device and name, "deviations only" | Table done, filters open |

## Consequences

- The header says whether the browser reaches the SCADA. Whether the SCADA reaches a turbine is the quality of its tags.
- In the hour repeated in autumn only the zone tells two equal times apart.
- Open: focus on the `<h1>` after navigation.
