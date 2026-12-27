# 0023. HMI shell: header, navigation by category; the tag table is Diagnostics

- Status: Accepted
- Date: 2026-12-14, last changed 2026-12-24

## Context

Every screen needs one frame. The concept has two layers, Operations and Lab, and the documents disagreed about where the tag table belongs.

## Decision

- **Header:** what an operator must see from any screen. Now: product and plant, the link to the SCADA (the worst of the open channels), theme, clock. With their features: alarms by priority, the count of substituted values, Learning mode, user and role.
- **Menu by category:** Operations (ISA-101 levels 1–3), Diagnostics (level 4), Lab, System. It is built from the route config (`describeScreen`), so **an item appears together with its screen**: a dead entry is a false promise.
- **The shell renders the screen title** as the only `<h1>`, with the path above it (`Diagnostics › Tags`). A screen has no header of its own.
- **The tag table is Diagnostics,** part of the product: engineers use it with or without the Lab.
- **Times of tags are UTC** and say so. The clock in the header shows the local time of the workstation, with date and zone in its title; so does a moment this workstation noticed itself, like the loss of the link. Components format times through `TIME_DISPLAY` and know neither zone nor format: `app.config.ts` provides `utcTime`, the clock and the link banner `workstationTime` for themselves.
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
- Open: UTC or local time in EU control rooms (`docs/open-questions.md`); focus on the `<h1>` after navigation.
