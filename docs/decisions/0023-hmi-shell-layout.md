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

- 2026-12-14, **plan: screens for several turbines.** With one turbine the tag table is the whole product; with eight (stage 1) and up to 1,000 tags (NFR-04) the operator moves from general to specific along the ISA-101 levels, and the screen header shows the path (`Overview › WTG03 › Tags`).

  | Screen | Content | When |
  | --- | --- | --- |
  | L1 Overview (OPS-01) | A tile per turbine: power, wind, `TurbineMode` as text, quality through `hmi-live-value`; plant total against 31.2 MW installed. All tiles alike when normal; only a deviation stands out, by text first, colour second. A tile opens that turbine | Stage 1 |
  | L3 Turbine faceplate | All tags of one turbine grouped by meaning (output, wind, mechanics, temperatures), state and faults on top; a link to the tags of this turbine | Stage 2, with the diagram |
  | L4 Tags | Filter by device and by name; "deviations only" (`Uncertain`/`Bad`); groups by device with a count of deviations (`WTG03 — 12 tags, 12 unreliable`); sticky table header; virtual scrolling when measurements under NFR-04 need it (`@angular/cdk`, with consent) | Filters with the second turbine (stage 1) |

  The connection indicator in the header is the browser's link to the SCADA; the SCADA's link to each turbine is the quality of its tags on the screens and, in summary, the System screen. The client state is kept by tag name and applied in batches of deltas, so these screens update only what changed (`docs/open-questions.md`, live data at scale).
- 2026-12-15, **the shell holds its parts; display goes to `ui/`.** `layout/` holds frames only: `layout/shell/` with its parts inside (`header/scada-link-status`, `header/utc-clock`), not as siblings of the frame. Each part is thin: the connection status says what a `ScadaLinkState` means (text and level), the clock owns the timer. They show it with two new `ui/` components, used by the shell and the tag table alike: `status-text` (a status in words with a level, a live region only when asked) — also the tag table's "Not live" notice; `utc-time` (one UTC format, "No data" for a missing time) — also the source time column, which showed an empty cell before. Next: the screen title moves to the route config and the shell, and `ui/page-header` (used by one screen, and a second "header" beside the shell's) becomes `layout/shell/screen-title`.
- 2026-12-15, **the indicator's source.** The shell reads `ScadaLink.state` (`core/scada-link`, ADR-0014): the worst of the open realtime channels, so a broken alarm channel is not hidden by a healthy telemetry channel; `null`, and no indicator, while no screen needs a live link. It used to inject the telemetry store, which started telemetry on every screen. The tag screen keeps its own "Not live" notice from its stream: that is the freshness of its data.
- 2026-12-15, **"screen", not "page".** The HMI is made of screens (ISA-101: displays); "page" means only the browser document. `TagsPage` is `TagsScreen`; `ui/page-header` goes with the next step (screen title in the shell).
- 2026-12-15, **the screen title is route config, rendered by the shell.** A route that is a screen spreads `describeScreen({ title, description })` (`core/navigation`); `CurrentScreen`, our `TitleStrategy`, names the browser tab "Tags · ScadaLab HMI" (WCAG 2.4.2) and gives the shell the current title and description; `layout/shell/screen-title` renders them once as our own `<h1>` (the kit's content header rendered an `<h2>` in shadow DOM; WCAG 1.3.1). Screens no longer render a header; `ui/page-header` is gone. A route without a title shows no screen title. Not yet: moving focus to the `<h1>` after navigation for screen readers (WCAG 2.4.3) — with the accessibility pass.
- 2026-12-15, **the menu is route config too.** `describeScreen` takes the screen's `category` (Operations, Diagnostics, Lab, System — the order of the menu); the shell builds the menu once from the top-level routes (`screenMenu`, `core/navigation`): one item per described route, empty categories left out. "A menu item appears together with its screen" now holds by construction: adding a screen never touches the shell. Icons are per category (`layout/shell`, a `Record` over the categories, so a new category does not compile without one); items have none. The title band shows the path above the `<h1>` (`Diagnostics › Tags`, a breadcrumb with `aria-current="page"`, steps not links: a category is not a screen); names from data (`WTG03`) join it later (`docs/frontend-screens.md`, open point 9). The header parts drawn in the wireframes but without data yet (alarms, substituted values, Learning mode, user) still come with their features.
- 2026-12-24, **the header: status with a dot, local clock, one theme button** (developer's decision). The clock shows the local time of the workstation in 24-hour form, without a label; the date and the zone are in its title. The times of tags stay in UTC and say so in the column header, so the two may differ by the zone. The dot is green and filled only with a live link, a coloured or grey ring otherwise, always with the words. Green says "connected" here and nowhere means a normal value of the plant. The button offers the other theme. `utc-time` has one consumer left and moved from `ui/` to `feature/tags`. Whether control rooms use local time or UTC is still open (`docs/open-questions.md`).
