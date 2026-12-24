# 0033. Angular Aria and our own egui-style kit inside the app, instead of Siemens iX

- Status: Accepted
- Date: 2026-12-21
- Supersedes: ADR-0022
- Amends: ADR-0007 (which libraries the presentation layers may import directly), ADR-0021 (`libs/ui-kit` is gone)

## Context

ADR-0022 brought Siemens iX in behind `libs/ui-kit`. Living with it showed the price of a styled kit for an HMI:

- **The look is the kit's.** Every rule of ours (ISA-101 colour only for deviations, our density, our status colours) was a mapping of `--hmi-*` onto `--si-sys-*`, plus fixes for gaps (`.ix-table` drew no line, the theme never reached `<html>`, three layout fixes); ADR-0022, Deviations.
- **Weight.** iX components and their loader were about 520 kB raw of a 1.07 MB initial bundle (ADR-0022, Deviations).
- **The design already existed elsewhere.** `experiments/rust-hmi-prototype/design-system/` (egui) holds our tokens (`tokens.rs`, `DesignTokens::for_density`) and the look we want; iX could only approximate it.

What an HMI needs from a library is behaviour that is hard to get right (keyboard, focus, ARIA roles of composite widgets), not a look. Angular Aria (22.3.4, MIT, the Angular team) is exactly that: headless directives for accordion, grid, toolbar, menu, listbox, tree, tabs, combobox. The Angular CDK (same team, already its peer) adds headless utilities.

The experiment ran in a worktree, branch `exp/aria-shell`, and was accepted by the developer on 2026-12-21.

## Options considered

1. **Keep iX** (ADR-0022). Pros: industrial components ready. Cons: the costs above; every rule of ours is a mapping onto another design system.
2. **Siemens Element or Angular Material** (measured in ADR-0022). Pros: Angular-native. Cons: the same problem of a look that is not ours, with a Bootstrap or Material theme to override.
3. **Angular Aria and the CDK for behaviour, our own CSS kit for the look** (chosen). Pros: the egui look and our tokens without a mapping layer; native elements first, so the browser gives keyboard and screen-reader behaviour; the initial bundle drops to 407 kB raw / 123 kB transferred (measured 2026-12-21, Lighthouse on the production build). Cons: every visual rule is ours to write and to check against WCAG.

## Decision

Option 3. The kit lives in the app, not in a library: it is CSS classes and tokens, nothing for Nx to isolate.

```
apps/hmi/src/
  styles/                  the kit: the only entry in project.json "styles"
    index.css              @layer tokens, base, components; one @import per file
    fonts.css              @font-face of IBM Plex Sans and Mono
    tokens/                foundation, density, font, theme-light, theme-dark
    base.css               body, focus ring
    components/            one file per egui widget: button, checkbox-radio, combo-box, popup, table…
  app/core/theme/          provideDisplay({ density, font, theme }), ThemeSetting
  app/core/storage/        BrowserStorage: the one place that touches localStorage
  app/ui/                  our components by meaning (value-display, status-text…), no kit re-exports
  app/tmp/gallery/         Lab → Gallery: every element in both themes, temporary, no tests
public/fonts/ibm-plex/     the font files and their OFL.txt
```

### How the kit is used

- **Native elements first, a class for the look.** `<button class="hmi-button">`, `<input type="checkbox">` inside `<label class="hmi-checkbox">`, `<select class="hmi-combo-box">`, `<dialog>` opened with `showModal()`, the popover API for menus and tooltips, `<progress>`, `<input type="range|number|color">`. The browser already gives focus, Space and Enter, Escape, the top layer and the screen-reader role; the kit only restyles (`appearance: none` keeps the semantics).
- **No 1:1 wrappers** (ADR-0007): a class is written in the template. A directive or component appears only when it adds behaviour or inputs. `hmiTable` (a directive that only added a class, needed while the class was iX's) was removed on 2026-12-21.
- **Cascade layers.** `@layer tokens, base, components`: components beat base, base beats tokens, whatever the specificity or file order. Angular component styles are unlayered and always beat the kit: local wins over shared.
- **Angular Aria and the CDK are treated alike.** Presentation layers (layout, pattern, feature, tmp) import the approved entry points directly, without a re-export: a re-export would hide the origin and isolate nothing, the API stays in the templates. Approved today: `@angular/aria/accordion`, `/grid`, `/toolbar`. An entry point is approved by adding it to `approvedAngularUi` in `frontend/eslint.config.mjs` when it is first needed, with a line under Deviations here. `ui/` may use any. Headless code (`core/`, `domain/`, the app root) imports no UI library. Where Aria and the CDK overlap (menu, listbox, tree, accordion), Aria is used; the CDK only for what Aria lacks (virtual scrolling, `LiveAnnouncer`, `HighContrastModeDetector`, `SelectionModel`).

### Display options: one call in the composition root

```ts
provideDisplay({ density: 'compact', font: 'plex', theme: { initial: 'light', userCanSwitch: true } })
```

- The provider sets `data-hmi-density`, `data-hmi-font` and `data-hmi-theme` on `<html>`; the token values live in CSS only, TypeScript names profiles, never a colour or a size (COMPOSITION_RULES CR-008 of the prototype).
- **Scoped overrides.** Any subtree may carry its own `data-hmi-*` (the Gallery shows both themes and every density side by side). Composite tokens that use `var()` (`--hmi-font-body`…) are declared on `[data-hmi-font]` as well as `:root`, because a custom property resolves its `var()` where it is declared.
- **Theme.** `userCanSwitch: false` fixes the theme for a site; when it may be switched, the choice is kept per workstation in `localStorage` through `BrowserStorage` (open question: workstation or user setting, `docs/open-questions.md`).
- **Typeface.** One per site, not a personal setting. `plex`: text in IBM Plex Sans, code and tag names in IBM Plex Mono; `plex-mono`: everything in Plex Mono. Chosen in the Gallery on 2026-12-21 against Inter + JetBrains Mono, Atkinson Hyperlegible Next + Mono and the system font (egui's Ubuntu and Hack by name, on no machine here). All candidates were SIL OFL 1.1; the losers were deleted. Self-hosted: the HMI runs in an isolated network (architecture rule 9), so no font CDN. Source: github.com/IBM/plex, plex-sans 1.3.6 and plex-mono 2.5.0, weights 400 and 500; `OFL.txt` beside the files, as the licence requires.

### Where the values come from

| Part | Source |
| --- | --- |
| Surfaces, text, status colours, spacing scale, type scale, card, density profiles | `experiments/rust-hmi-prototype/design-system/src/tokens.rs` (`DesignTokens::for_density`), CSS-cased: `colors.text_primary` → `--hmi-color-text-primary` |
| Widget fills, strokes, selection, radii, shadows | egui 0.38.1 `style/widget_visuals.rs` (`Widgets::light`, `Widgets::dark`), `style/visuals.rs` (`Selection`), `theme/default_style.rs` |
| Spacing inside widgets: indent 18, icon spacing 4, separator 6, menu 2, slider width 100, combo width 100, rail 8, icon width 14 / inner 8 in compact | egui `style/spacing.rs` |
| Widget shapes: check polyline, radio dot, collapsing triangle, slider handle, spinner arc | egui `widgets/checkbox.rs`, `radio_button.rs`, `containers/collapsing_header.rs`, `widgets/slider_core.rs`, `widgets/spinner.rs` |
| Dark theme | egui `Visuals::dark`; `tokens.rs` has no dark theme. Status colours are ours (egui's error red is 4.31:1) |

### Spacing levels

From `docs/research/hmi-isa101/notes.md`: small steps inside controls and between items of a group, medium steps as padding of containers, large steps between page sections [CARBON-SP, ATL-SP]. Each level is at least the one inside it, so groups read as groups [NNG-PROX; NUREG-0700 1.1-25, 1.5-8].

| Token | compact / standard / comfortable | Use |
| --- | --- | --- |
| `--hmi-item-spacing` | 4 / 8 / 12 | between items of one group (egui item_spacing 8 in standard) |
| `--hmi-popup-padding` | 6 / 8 / 12 | menu, tooltip, combo list, group frame (egui window margin 6 in compact) |
| `--hmi-dialog-padding` | 12 / 16 / 24 | window and modal; egui's 6 px put text at the edge |
| `--hmi-control-min-height` | 26 / 34 / 44 | every control and selectable label, ≥ 24 px (WCAG 2.5.8) |
| `--hmi-table-cell-padding` | 4·8 / 8·12 / 12·16 | a 13 px line (18 px) plus padding and the 1 px separator gives rows of 27 / 35 / 43 px, about the control height of the profile |

### Deviations from egui, each for WCAG 2.2 AA (ADR-0016)

Contrast computed with the WCAG relative luminance.

| Where | egui | Ours | Why |
| --- | --- | --- | --- |
| Button at rest | no stroke; gray 230 on 248 is 1.18:1 | 1 px control border | 1.4.11: 3:1 to identify a control |
| Checkbox and radio box | stroke on hover only; box vs card 1.47:1 light, 1.34:1 dark | 1 px border at rest | 1.4.11 |
| Text edit at rest | no stroke (light) | control border | 1.4.11 |
| Control border | — | `#6e767d` light (3.7:1 on the panel), `#7a7a7a` dark | 1.4.11 |
| Selectable label and menu item | 2 px padding, a 22 px target | at least `--hmi-control-min-height` | 2.5.8 (Lighthouse flagged the shell menu) |
| Progress fill | light selection fill, 1.65:1 on white | `selection-active` | 1.4.11 |
| Hyperlink (light) | (0, 155, 255), 2.60:1 on a card | `#006bb3`, 4.95:1 | 1.4.3 |
| Status colours as text | `tokens.rs`: alarm critical `#B52D28` 4.44, warning `#C18B20` 2.83, muted and quality unknown `#777F86` 2.90, normal `#347046` 4.22 | a darker twin for text: `#A42823`, `#7A5200`, `#565E66`, `#2F6A40`; the tokens.rs value stays for fills | 1.4.3, 4.5:1 on the canvas |
| egui warn and error colours | 2.79 and 3.76 on gray 248 | not used | 1.4.3 |
| Body weight | Ubuntu Light (300) | 400 | 300 at 13 px is too faint for an HMI |
| Spin buttons of a number field | none (DragValue) | hidden; arrow keys still step | they push the number off centre in Chrome |
| Disabled | `disabled_alpha` 0.5 | the same | 1.4.3 exempts inactive controls |

Other choices kept from egui: table stripes off by default, calm when normal (ISA-101); the combo list follows the kit only where `appearance: base-select` is supported (Chromium), elsewhere the system draws it; the spinner stops when motion is reduced.

## Consequences

- **Easier:** the look is one set of files we own; a rule of ours is a line of CSS, not a mapping onto another system. The Gallery renders the real classes and tokens, so it cannot drift from the product. No kit upgrade can break the HMI.
- **Harder:** every widget's look and its contrast is ours to keep. Composite widgets come from Aria; anything Aria and the CDK lack (a date picker, a chart) is ours to build or a new library to choose (ADR-0007).
- **Remember:** a new widget gets a file in `styles/components/`, an example in the Gallery and a contrast check in both themes; a new Aria or CDK entry point gets a line in `approvedAngularUi` and here.
- **Open:** forced colours (Windows high contrast: the checkbox mask may vanish), `tabular-nums` for live values, an input error state, green for normal and the flash rate (`docs/research/hmi-isa101/notes.md`, open questions), theme as a workstation or user setting.
- **Verify:** `pnpm check:agents` (ESLint rejects an unapproved Aria or CDK import outside `ui/`, and any UI library in `core/` or `domain/`); the Gallery in both themes and three densities; Lighthouse on `pnpm build && pnpm serve:dist` (2026-12-21: Performance 100, Accessibility 100, Best Practices 100 on Overview).

## Deviations

- 2026-12-21 — `@angular/aria/accordion`, `/grid`, `/toolbar` approved: the shell menu (accordion, toolbar for the theme switch) and the Gallery table (grid).
- 2026-12-23 — `core/storage/` is now `core/browser/`: wrappers of browser APIs in one module (`BrowserStorage`, `wakeUps`), instead of a folder for one class or function each.
- 2026-12-24 — The warning fill is no longer the `#C18B20` of `tokens.rs`: beside the pale critical zone of the power scale it had the same lightness (contrast 1.03 in the light theme). Now `#F0B800` in the light theme (1.71) and `#F2C230` in the dark one; the critical fill in the dark theme is `#E5382F`. Warning text in the light theme stays `#7A5200`. The light fill is too pale for text and thin lines: use the `-text` token there.
