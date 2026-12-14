# 0022. UI kit: Siemens iX behind `libs/ui-kit`, narrow wrappers when a feature needs one

- Status: Accepted
- Date: 2026-12-14
- Amends: ADR-0007 (which kit, where it is imported, what "the kit is used directly" means), ADR-0021 (a third kind of library: an adapter of a third-party package)
- Resolves: "UI kit: Siemens iX or Angular Material / PrimeNG" (`docs/open-questions.md`)

## Context

The open question put the kit after stage 0, and stage 0 excludes UI design (`CLAUDE.md`). The developer decided to bring the kit in now: the tag table of stage 0 is the first real screen, and building it twice (plain HTML, then a kit) costs more than choosing now. This is a recorded exception to the stage 0 scope.

Siemens iX is a design system made for industrial interfaces (`docs/concept/04-hmi-references.md`). It was chosen without a hands-on comparison with Angular Material or PrimeNG; that comparison is not planned.

**ADR-0007 contradicts itself:** "Buttons, inputs, dialogs and tables get no 1:1 wrappers: the kit is used directly", while kit imports are allowed only in `ui/` and `layout/`. A feature that needs a button has no way to get one.

### Facts checked (2026-12-14, from the published packages; the docs page `ix.siemens.io/docs/installation/angular` returned 404)

| Fact | Source |
| --- | --- |
| `@siemens/ix-angular` 6.1.0, `@siemens/ix` 6.1.0, `@siemens/ix-icons` 4.0.1 — all MIT | npm registry, `LICENSE` files |
| Peers of `@siemens/ix-angular`: `@angular/core` and `@angular/forms` `>=21.2.25`, `@siemens/ix-icons ^4`; iX itself is built with Angular 21 | `package.json` of the package and of the repo |
| The optional peers of `@siemens/ix` (luxon, floating-ui, stencil) are not imported by its components | search of `@siemens/ix/components` |
| Entry point `@siemens/ix-angular/standalone`: one standalone component per element; each registers its own custom element; no provider function | `types/siemens-ix-angular-standalone.d.ts`, `fesm2022` |
| The open-source theme is `community`; `ix-application` takes `theme` and `colorSchema` (`light`, `dark`, `system`) | `dist/siemens-ix/siemens-ix.css`, `dist/types/components.d.ts` |
| Icons: `addIcons({ iconX })` registers only the icons used; no asset copy | `@siemens/ix-icons` README |
| `ix-menu-item` has `href` and `active`, no router integration | `components.d.ts` |
| No table component and no table CSS class in v6 | `siemens-ix.css` |
| The wrappers inject `NgZone`; zoneless is not mentioned | `fesm2022` |

## Options considered (for wrappers)

1. **1:1 wrappers for every component** (`hmi-button` = `ix-button`). Pros: replacing the kit touches only the wrappers. Cons: every input, event, form integration (`ControlValueAccessor`), focus and keyboard behaviour re-exposed and re-checked at every iX upgrade; rejected by ADR-0007.
2. **Features use approved kit primitives from `@scadalab/ui-kit` directly.** Pros: cheapest. Cons: kit API in every feature template; nothing stops a feature from using a colour or variant that ISA-101 reserves for deviations.
3. **Narrow wrappers when a feature needs one.** A `ui/` component appears only when a feature needs the control, with a reduced API of our own (`hmi-button` with `primary | secondary | danger`, not every iX variant). Pros: each wrapper carries an HMI rule (ISA-101 colour use, ADR-0016); cost grows with real needs. Cons: replacing the kit rewrites `ui-kit`, `ui/` and `layout/`.

## Decision

Siemens iX 6.1.0, light `community` theme; option 3 for wrappers.

```
libs/ui-kit/                 type:ui-kit   the only project that imports @siemens/ix*
  src/index.ts               the approved iX components (re-exports) and provideUiKit()
  src/provide-ui-kit.ts      icon registration
  src/ui-kit.css             iX styles; --hmi-* tokens mapped to iX tokens (ADR-0007)
apps/hmi/src/app/
  layout/                    the shell on iX directly (ix-application, ix-menu, ix-content)
  ui/                        our components: meaningful (value-display) and narrow wrappers (when needed)
```

- **Who imports what.** Nx bans `@siemens/ix*` in `type:app` (`bannedExternalImports`); `type:app` may depend on `type:ui-kit`. Inside the app, `@scadalab/ui-kit` is allowed only in `ui/` and `layout/`; features and patterns use `ui/` components. `app.config.ts` gets the kit setup through `ui/` (`provideUi()`).
- **Narrow wrappers.** Created when a feature needs the control, never in advance; the API names our meaning, not the kit's variants.
- **Theme.** Set on `ix-application` (`theme="community"`, `colorSchema="light"`), in `layout/`. Colours used by our components are `--hmi-*` tokens, mapped in `ui-kit.css`.
- **The kit's packages** at exact versions; `@siemens/ix` and `@siemens/ix-icons` are direct dependencies because the CSS and the icons are imported from them (pnpm resolves only declared packages).

## Consequences

- Features never see the kit; ADR-0007's contradiction is resolved: "used directly" holds for `ui/` and `layout/` only.
- Angular 22 and zoneless are not stated as supported by iX: verified by our build, tests and a run of the app; a failure is recorded under Deviations.
- The tag table is plain HTML with our styles (no iX table).
- ISA-101: the light theme is a starting point; colours for deviations come from `--hmi-*`, not from iX defaults. Contrast is checked against ADR-0016 when screens are styled.
- Stage 0 scope gets an exception (kit and shell); `docs/plan/stage-0.md` and `CLAUDE.md` say so.

## Deviations

- 2026-12-14, **the initial bundle budget is 1 MB (warning) / 1.5 MB (error)**, up from the Angular default 500 kB / 1 MB, in `apps/hmi/project.json`. Measured with `nx build hmi --stats-json` after the shell: `main` 750 kB raw, 143 kB compressed — Angular 287 kB, iX components 420 kB (each element pulls the elements it uses: `ix-menu` brings about, settings, avatar, tooltips), the iX lazy loader 103 kB, iX icons 32 kB, our code 4 kB. The loader is there because `@siemens/ix-angular/standalone` and `/common` import the root of `@siemens/ix` (its lazy-loading build) next to the custom elements.
  - **Checked and not taken: iX web components without `ix-angular`** (a scratch build, `defineCustomElement` from `@siemens/ix/components`, `CUSTOM_ELEMENTS_SCHEMA`): initial 903 → 802 kB raw, but 150 → 146.6 kB compressed (−3.4 kB). The price: no template type checking for those elements, untyped events (narrowing code instead of `as`), no form value accessors (needed for the command forms of stage 2), no `ModalService`/`ToastService` (their plain functions import the root of `@siemens/ix` again).
  - With the tag table and `HttpClient` the initial total is 952 kB raw, 165 kB compressed. For an HMI on a plant LAN, cached after the first load, this is acceptable; the error limit still catches a jump.
- 2026-12-14, **lighter kits measured, iX kept.** The same app (shell with header and one-item menu, tag table, `HttpClient`) built in scratch copies with each kit; initial bundle raw / compressed: **iX 952 / 165 kB**, **Siemens Element** (`@siemens/element-ng` 51.10.0, MIT, Angular-native, peer `@angular/core: 22`) **931 / 158 kB** — the weight moves from JS to CSS (the Bootstrap-based theme, 427 / 30 kB, with every component's styles), **Angular Material** 22.3.3 **388 / 98 kB**. The common base (Angular, router, our code) is about 260 kB raw. A 67 kB difference does not matter for an HMI on a plant LAN with a browser cache, so size does not decide: iX stays for its industrial components and look. **Fallback:** if iX fails with Angular 22 or zoneless, Siemens Element is the first alternative (same design language, Angular 22 stated, full template type checking). Also checked: PrimeNG is no longer MIT (a community licence with a revenue limit), not a candidate.
- 2026-12-14, **iX on Angular 22, zoneless: runs.** The shell and the tag table loaded in the browser (dev server) with no errors in the browser console; the table showed the SCADA snapshot. Not yet checked by hand: the active state of the menu item, the skip links by keyboard (ADR-0016).
- 2026-12-14, **the theme is set on `<html>` by `provideUiKit()`, not on `ix-application`.** In the browser the shell came without iX styles (serif font, oversized icons): `ix-application` in iX 6.1.0 applies `theme` and `colorSchema` only in its `@Watch` handlers, that is on a change, never at first render, so `data-ix-theme` and `data-ix-color-schema` never reached `<html>` and every `--si-sys-*` token was undefined. Checked in `@siemens/ix/components/ix-application.js` (`changeTheme`, `componentWillLoad`). `provideUiKit()` now sets both attributes the way iX's own theme switcher does (`document.documentElement.dataset`). The types alone did not show this; a run in the browser did.
- 2026-12-14, **three layout fixes the kit needs outside its starter template.** Each scrolled the page or the content sideways, found in the browser: (1) `body` keeps the browser's 8px margin while `ix-application` is exactly `100vw × 100vh` → `body { margin: 0; overflow: hidden }`; (2) `hmi-root` and `hmi-shell` are inline custom elements, the line box under `ix-application` made the page taller than the window and a visible scrollbar is not subtracted from `100vw` → `:host { display: block }`; (3) `ix-content` has `width: 100%` and padding, but `border-box` only on `:host *`, not on the host → `ix-content { box-sizing: border-box }`. Fixes 1 and 3 live in `libs/ui-kit/src/ui-kit.css` with the kit; fix 3 was found by the developer in DevTools. Also: iX does have spacing tokens (`--si-sys-sizing-spacing-*`); screen paddings in `rem` move to them through `--hmi-*`.
