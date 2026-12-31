# 0033. Angular Aria and our own egui-style kit inside the app, instead of Siemens iX

- Status: Accepted
- Date: 2026-12-21, last changed 2026-12-31
- Supersedes: ADR-0022

## Context

With Siemens iX every rule of ours was a mapping onto another design system, and the kit was about half of the initial bundle. What an HMI needs from a library is behaviour that is hard to get right (keyboard, focus, ARIA roles), not a look. The look already existed in our egui prototype (`experiments/rust-hmi-prototype/`).

## Decision

**Behaviour from Angular Aria and the CDK (MIT), the look from our own CSS** in `apps/hmi/src/styles`: tokens `--hmi-*` and one file per widget, in cascade layers.

- **Native elements first, a class for the look:** `<button class="hmi-button">`, `<dialog>`, the popover API. The browser gives focus, Escape and the role. No 1:1 wrappers.
- **Presentation layers import approved Aria and CDK entry points directly;** the list is `approvedAngularUi` in `frontend/eslint.config.mjs`. Where both have a widget, Aria is used.
- **Density, font and theme are one call,** `provideAppearance()` in `app.config.ts`. TypeScript names profiles; the values live only in CSS.
- **IBM Plex** (SIL OFL 1.1) is self-hosted: the HMI runs in an isolated network.
- **The values** come from the prototype's `tokens.rs` and egui 0.38.1.

**Where WCAG 2.2 AA (ADR-0016) wins over egui:** controls have a border at rest (egui's grey button is 1.18:1 on the background, 3:1 is needed); every target is at least 24 px high; status colours have a darker twin for text (the `-text` tokens); body weight is 400, not 300.

**Spacing grows outwards:** items of a group < padding of a container < distance between sections, so groups read as groups.

## Rejected

- **Keep iX:** the cost above.
- **Siemens Element, Angular Material:** the same problem with another look to override.

## Consequences

- The initial bundle fell to 407 kB, 123 kB transferred (2026-12-21).
- The look and its contrast are ours to keep: a new widget gets a file in `styles/components/`, an example in the Gallery and a contrast check in both themes.
- What Aria and the CDK lack (a date picker) is ours to build or a new library to choose.
- **Charts: uPlot 1.6 (MIT, no dependencies),** chosen on 2026-12-27 over our own SVG: several tags and zoom would mean writing a chart library. Only `ui/trend-chart/trend-canvas/` knows it, loaded by `@defer` to stay out of the initial bundle. A canvas is invisible to a screen reader, so quality marks, the cursor and the key stay HTML.
- Open: Windows high contrast, `tabular-nums` for live values, an error state of inputs.
