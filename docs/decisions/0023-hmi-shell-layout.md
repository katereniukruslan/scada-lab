# 0023. HMI shell: header, navigation by category, screen header; the tag table is Diagnostics

- Status: Accepted
- Date: 2026-12-14
- Amends: `docs/concept/01-concept.md` and `docs/concept/04-hmi-references.md` (the tag table belongs to the product as ISA-101 level 4, not to the Lab layer)

## Context

With the kit in place (ADR-0022) the app needs a frame every screen lives in. The project already has inputs for it: six takeaways from the Ignition review and the ISA-101 levels (`docs/concept/04-hmi-references.md`), two layers — Operations and Lab — with a "Learning mode" toggle (`docs/concept/01-concept.md`, LAB-01), and the feature list OPS-01…09, LAB-01…09.

Two documents disagree: the concept says the Lab layer "is invisible" when Learning mode is off, while the HMI references put the tag table, our only screen, in the Lab layer.

## Decision

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ScadaLab HMI · Wind farm    [connection] [alarms] [substituted]  12:04:31 UTC │  header, every screen
├──────────────┬───────────────────────────────────────────────────────────┤
│ OPERATIONS   │ Screen title                                              │
│ DIAGNOSTICS  │ one line about the screen                                 │
│  Tags        │                                                           │
│ LAB          │ content                                                   │
│ ── System    │                                                           │
└──────────────┴───────────────────────────────────────────────────────────┘
```

- **Header** (`layout/`): product and plant name, then what an operator must see from any screen — the connection indicator (with SignalR), the alarm indicator by priority (stage 1, OPS-04), the counter of substituted values (later), the clock, the Learning mode toggle (stage 1, LAB-01), the user and role (stage 3, OPS-09).
- **Time is UTC**, shown with its label ("12:04:31 UTC"); timestamps on screens are UTC too. One reference for values and events from devices in any time zone. The practice in EU power control rooms is still to be checked against sources (`docs/open-questions.md`).
- **Navigation** (`ix-menu`) by category: **Operations** (ISA-101 levels 1–3: overview, single-line diagram, alarms, events, trends, reports), **Diagnostics** (level 4: the tag table), **Lab** (inspectors, scenarios, fault injection, glossary), **System** at the bottom (the status of the SCADA itself, takeaway 2).
- **A menu item appears together with its screen.** No "coming soon" items: in an HMI a dead entry is a false promise.
- **Screen header**: a title and one line about the screen, through `hmi-page-header` in `ui/` (the first narrow wrapper, ADR-0022); later the path through the hierarchy (Overview → WTG01 → faceplate).
- **The tag table is Diagnostics**, part of the product: engineers use it whether or not Learning mode is on. The Lab layer adds its own things to it (the value trace of LAB-01, the inspectors).
- **Device**: a control-room monitor first; the single-line diagram is for a large screen, a phone gets the overview and alarms (takeaway 6).

## Consequences

- The shell has a place for every later indicator; each is added with its feature, not as a placeholder.
- The tag table shows the reason for a bad quality (ADR-0002, D5) in the operator's words, and its times in UTC.
- The concept and the HMI references are corrected in the same change.
- How the menu looks with one category of one item is checked by eye; iX categories are expandable groups.

## Deviations
