---
name: hmi-angular
description: Angular components, templates, CSS and HMI accessibility.
---

# hmi-angular

Read docs/frontend-code-style.md from the repository root, and docs/frontend-forms.md before a form.

- **Angular 22:** standalone components, signals, zoneless, `OnPush` (the default, not written), `@microsoft/signalr`, NgRx SignalStore (ADR-0041).
- `ui/` knows no domain types and no domain words: a text about the plant or the SCADA is an input. A component a library may replace keeps its contract apart from the drawing (`ui/trend-chart/trend-span.ts`), and tests of a screen check its inputs, not its DOM. Missing data is `null` and an explicit "no data", never `0`. `as` is banned everywhere.
- Never write a time zone or a date format in a component, template or text: inject TIME_FORMAT and call format(). ui/ has the token and the contract, core/time the implementation, `workstationTimeFormat`, given in provideDisplay (app.display.ts, ADR-0023). The present moment is NOW from core/time, never `new Date()`.
- Data are read only: every field of a type is `readonly`, an array is `readonly T[]`, a set or map `ReadonlySet`, `ReadonlyMap`; lint holds it. Then `input<TagValue>()` needs no `Readonly<…>`.
- Accessibility — WCAG 2.2 AA (ADR-0016): `aria-live` only for changes of state, everything by keyboard, blinking ≤ 3 Hz.
- Prefix `hmi-`, signals, `OnPush`, zoneless. Colours — `--hmi-*`, ISA-101: colour only for deviations, quality as a separate cue, not by colour alone.
- Give each component its own folder except the root App. Use styleUrl for CSS (diagram symbols in ui/symbols/ keep template and `styles` in one file) and keep shared telemetry presentation in pattern/telemetry.
- Use `*.texts.ts` for English labels and accessible names, and `*.config.ts` for configuration beside its consumer. Keep API message validation in `.schema.ts` files, the rules of a form in `<name>-form.schema.ts` beside it, and wire-to-model conversions in `.mapper.ts` files.
- ADR-0008, `docs/concept/04-hmi-references.md`, `docs/assets/hmi-mnemonic-demo.html`
- Use four spaces for TS, HTML and CSS under apps/*/src and libs/*/src. Run `pnpm format` in frontend/ and verify with `pnpm lint`. Prettier groups imports by origin. Keep side-effect imports in execution order. ESLint separates adjacent groups of injected dependencies, bindings, state and computed values and methods. Separate sibling @if and @for blocks from adjacent elements with a blank line. Keep consecutive @let declarations together with the following block or element. Keep related fields together. Add a blank line manually where a change of purpose is only clear from the content.
