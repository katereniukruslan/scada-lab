# Frontend architecture

Angular 22: standalone, signals, zoneless, `OnPush`. Decisions: ADR-0014 (structure and boundaries), ADR-0007 (library wrappers by meaning), ADR-0006 (snapshot + deltas), ADR-0008 (mimic diagram), ADR-0016 (accessibility).

An Nx workspace (ADR-0020, ADR-0021): one Angular application `apps/hmi` with the folders below, and pure domain logic in libraries under `libs/domain/`.

## Folder structure

```
apps/hmi/src/app/
  core/              no UI: state, server contract, API; one folder per domain
    realtime/        live channels to the SCADA server, the transport every domain uses; SignalR only in signalr/
    scada-link/      the browser's link to the SCADA server as the operator sees it: the worst open channel (no session: auth, stage 3)
    screen/          the screen the router shows: tab title, title and description for the shell (CurrentScreen)
    telemetry/       store (signals), api/ (Zod schemas, wire mapping, REST) (stage 0)
    station/         plant equipment and diagram (stage 2)
    operations/      commands, alarms (stages 2–4)
  layout/            frames around <router-outlet />, only frames: shell now; auth (stage 3), wall screen later
    shell/           header, navigation, content; its parts inside: header/scada-link-status, header/utc-clock, screen-title
  ui/                standalone components only: inputs/outputs, no domain types, no services or providers
    value-display/   a value with unit and quality mark (stage 0)
    status-text/     a status in words with a level: normal, warning, critical (stage 0)
    utc-time/        a time of day in UTC, "No data" for a missing one (stage 0)
    charts/          chart wrappers (ECharts or uPlot)
    mimic/           SVG symbols of the mimic diagram: g[hmi-breaker], g[hmi-turbine]
  pattern/           embeddable use cases with their own data: live-value, tag-inspector, operate-device
  feature/           screens by route, lazy: tags (stage 0)
  app.routes.ts, app.config.ts
libs/
  domain/telemetry/  pure TypeScript: TagValue, DataQuality, snapshot + sequence + deltas  @scadalab/domain/telemetry
  api-client/        generated REST client (ADR-0019), used only by core/<domain>/api/      @scadalab/api-client/<document>
  ui-kit/            Siemens iX adapter (ADR-0022): approved components, theme, --hmi-*    @scadalab/ui-kit (ui/, layout/ only)
styles/tokens.css    --hmi-* variables and their mapping to the kit's tokens
```

A domain library holds models and pure rules; never Angular, RxJS, signals, Zod, SignalR or the generated client (ADR-0021). The app's `core/<domain>/` wraps it in signals and talks to the server.

### Which type to choose

| Question | Type |
| --- | --- |
| Can you navigate to it by URL? | `feature/` |
| Embedded in different screens and gets its own data from `core/`? | `pattern/` |
| Embedded in different screens, data only through inputs? | `ui/` |
| No UI: data, logic, server communication? | `core/<domain>/` |
| A frame around the screens (header, navigation)? | `layout/`; a part only that frame uses lives inside it (`layout/shell/header/`) |
| Needed by one screen only? | Inside that feature |

**Place it as precisely as possible.** A component goes to `ui/` only when it is generic **and** actually used in more than one place: one used only by a frame lives in that frame, one used only by one feature lives in that feature; it moves to `ui/` when a second user appears, not when one is expected. `ui/` and `layout/` hold standalone components, directives and pipes only; providers are wired in `app.config.ts`, the composition root (the kit's `provideUiKit()`, ADR-0022). `layout/` may know app state from `core/` (the connection state, later the user): it says what that state means and shows it with `ui/` components.

## Dependency rules

```
feature ──▶ pattern ──▶ ui
   │           │         ▲
   └───────────┴──▶ core (through the domain's index.ts)
layout ──▶ ui, core
```

- Dependencies point down only. `core/` does not import `feature/`, `pattern/`, `layout/`, `ui/`: data goes up as signals (read-only), calls go down as methods.
- **Domains in `core/` are independent:** `telemetry` does not import `operations`. Shared infrastructure is `core/realtime/`; `core/scada-link/` is a domain that reads it. Domains meet only in `feature/` and `pattern/`.
- A domain exposes only `index.ts`; nobody reaches into its internal files from outside (like `internal` in C#, ADR-0013).
- Features do not import each other.
- `ui/` knows no domain types: it receives `state: 'reliable' | 'questionable' | 'unreliable'`, not `DataQuality`. The translation is in `pattern/` (`toValueState` in `pattern/live-value`): `core/` may not import `ui/`, so a domain cannot return a `ui` type.

Enforced in two ways (ADR-0021). Between projects, Nx `@nx/enforce-module-boundaries` checks the tags: the app depends on `type:domain` and `type:api-client`, a domain library only on its own scope, and `bannedExternalImports` keeps `@angular/*`, `rxjs`, `zod` and `@microsoft/signalr` out of `type:domain`. Between folders of the app, `no-restricted-imports` per folder in `frontend/eslint.config.mjs` checks the rules above. Libraries (UI kit, charts, `@microsoft/signalr`) are allowed only in `ui/`, `layout/`, `core/scada-link/`; the app root may import only `provideUiKit` from the kit (`allowImportNames`). One exception: Zod, the schema library, is allowed only in `core/<domain>/api/`; schemas stay inside the domain and only models leave it (ADR-0007, ADR-0015).

Wrappers are by meaning, not by component (ADR-0007): a value with quality, charts, transport. Buttons, fields and dialogs come from the kit directly inside `ui/` and `layout/`.

## Sub-features (the "fractal" structure)

A large feature is split into lazy sub-features in its own folder, usually by navigation level (which are also the ISA-101 levels). The same rules hold at every level: siblings are isolated, shared code moves **one level up**.

| Used by | Where it goes |
| --- | --- |
| One feature or sub-feature | Stays inside |
| Several sub-features of one parent | `feature/<parent>/` |
| Several top-level features | `ui/`, `pattern/` or `core/<domain>/` |

Extract only when there is a second consumer. Isolation matters more than DRY.

```
feature/
  tags/                         stage 0: tag table, no sub-features
  turbines/                     stages 1–2
    turbine-mode-badge.component   needed by both sub-features → lives in the parent
    list/                       sub-feature: all turbines
    detail/                     sub-feature: /turbines/:id (level 3)
      overview/  events/  diagnostics/   tabs through children
  lab/
    frame-hex.component         needed by both inspectors → lives in lab/
    modbus-inspector/           stage 1
    iec104-inspector/           stage 3
```

## Models, API and state

| What | Where |
| --- | --- |
| Domain models and pure rules (`TagValue`, `DataQuality`, snapshot + deltas) | `libs/domain/<domain>`, a file per concept (`tag.ts`); no Angular, RxJS, Zod or transport (ADR-0021) |
| Server contract and its validation | `core/<domain>/`, two kinds (ADR-0015). REST: a client generated from OpenAPI into the library `@scadalab/api-client/<domain>` (ADR-0019), imported only by `api/`, + DTO → model mapping. SignalR: data arrives as `unknown`, a Zod schema checks every field and the parser builds the model; tests follow a table of examples. No `as` |
| HTTP and live calls | `core/<domain>/api/`; live channels come from `core/realtime/` (`RealtimeChannels`) |
| Shared server state | A signal-based singleton store in `core/<domain>/`; one subscription per tag for the whole application |
| Feature state (filter, sorting) | A service in the feature route's `providers`; dies with the feature |
| Pattern instance state | A service in the component's own `providers` |
| State for a link (tab, filter) | Route query parameters |
| View models (`ValueState`, a table row) | Next to whoever renders them |

No state library: signals for state, RxJS for streams (hub messages), transformation in the store.

**The model is always our own.** Wire types (the generated REST client, the hub schemas) stay inside the app's `core/<domain>/`; its `index.ts` exports the store, never `api/`. `api/` is the only folder that knows both shapes, and both transports go through its mapper: REST — generated client → `telemetry-api.ts` → mapper; SignalR — `unknown` → schema in `hub-messages.ts` → mapper. The domain library cannot import `api/` at all: it is another project. The model repeats much of the contract today; that duplication is the price of the boundary: a change of the contract changes the mapper, not the store or the screens.

### Telemetry in stage 0

```
libs/domain/telemetry/src/       @scadalab/domain/telemetry: our language, pure TypeScript (ADR-0021)
  tag.ts                         TagValue, DataQuality, QualityReason
  telemetry-stream.ts            TagSnapshot, TagDelta
  telemetry-sync.ts              snapshot + sequence + deltas as pure functions: startSync, receiveDeltas, receiveSnapshot (ADR-0006)
apps/hmi/src/app/core/telemetry/
  index.ts                       public API of the folder: the store, never api/
  telemetry-stream.ts            TelemetryStream = LiveFeed<ParseResult<TagDelta>> + InjectionToken (Angular)
  tag-store.ts                   feeds the domain's sync, requests snapshots it asks for; signals for the screens
  api/                           the only place that knows the server's shapes; Zod only here
    hub-messages.ts              Zod Mini schemas of the hub messages, wire types; unknown → model; fails at the boundary
    wire-mapping.ts              wire → model for both transports (REST DTO, hub message)
    telemetry-api.ts             GET /api/v1/tags through @scadalab/api-client/telemetry (ADR-0019); DTO → model
    live-telemetry-stream.ts     the stream over its realtime channel: open('/hubs/telemetry').feed('TagChanged', parse)
    provide-telemetry-api.ts      both transports for app.config.ts
apps/hmi/src/app/core/realtime/
  realtime-channels.ts           abstract RealtimeChannels (the port and DI token): open(path), opened; ChannelState, Liveness, LiveFeed<T>
  signalr/signalr-channels.ts    SignalRChannels: one hub connection per channel, retries forever; the only SignalR import
  provide-realtime.ts            { provide: RealtimeChannels, useClass: SignalRChannels } — replace the transport here
  testing/fake-channels.ts       channels without a network, for specs
apps/hmi/src/app/core/scada-link/
  scada-link.ts                  ScadaLink: `state` = the worst open channel, null while none is open; reads, opens nothing
  scada-link-state.ts            ScadaLinkState, worstOf()
apps/hmi/src/app/pattern/live-value/
  value-state.ts                 DataQuality → reliable | questionable | unreliable (core may not import ui)
```

Data flow: server → `core/telemetry/api/hub-messages` → `core/telemetry/tag-store` → `feature/tags` (`computed`: filter, rows) → `pattern/live-value` → `ui/value-display`.

### Transport

```ts
// core/realtime: one shape for every live stream, no transport type in it
export interface LiveFeed<T> {
  readonly liveness: Signal<Liveness>;                   // waiting | live | interrupted (later: replay)
  readonly connected: Observable<void>;                  // each (re)connect: the reader starts over (ADR-0006, step 4)
  readonly messages: Observable<T>;
}

// core/telemetry: the live half; the snapshot half is TelemetryApi (REST). TagStore depends on both, never on SignalR.
export type TelemetryStream = LiveFeed<ParseResult<TagDelta>>;   // a malformed message is a failed parse
export const TELEMETRY_STREAM = new InjectionToken<TelemetryStream>('TelemetryStream');

// provideTelemetryApi(); provideRealtime() picks the transport behind RealtimeChannels
{ provide: TELEMETRY_STREAM, useFactory: liveTelemetryStream }
```

Reconnecting: SignalR retries at once, after 2 s and 5 s (`reconnecting`); then the connection closes and `SignalRChannels` tries every 10 s for ever (`disconnected`). While the store resynchronises, the screens keep the last values.

Replay mode is for the static demo on GitHub Pages: the same two ports (`TELEMETRY_STREAM` and the snapshot) served from a recorded file.

## Code style

Format: "rule → why".

- **File names say what is inside**, words separated by hyphens, no type suffix except `.spec.ts` (`tag.ts`, `tag-store.ts`, `hub-messages.ts`; Angular style guide, "Naming"). Inside a domain of `core/`, files sit in segments by role: `model/` (our types and state), `api/` (the server: contract, schemas, mapping), `lib/` (pure functions). Why: the folder says the role, so the name does not need to; the segments make the boundary "only `api/` knows the server" checkable by folder (ADR-0014).

- **Prefix `hmi-`** for the whole client, including engineering and lab screens: `<hmi-live-value>`, `g[hmi-breaker]`, directives `[hmiTooltip]`. Matches the `--hmi-*` tokens and does not depend on the project name. Set in `angular.json` → `prefix`, ESLint `component-selector` / `directive-selector`.
- **4-space indent** in `frontend/` (as in C#), Prettier.
- **Strictness:** `strict` in TypeScript; `strictTemplates`, `strictStandalone`, `strictInputAccessModifiers`, `typeCheckHostBindings`, extended diagnostics as errors; `typescript-eslint` `strict` and type-checked sets; `explicit-member-accessibility` (like access modifiers in C#).
- **No `as`, parsers included:** `as` means "trust me", and a parser trusts nothing — it narrows the type with checks. Otherwise the contract can be "fooled", and the error surfaces far from its cause. `as const` is not a cast and is allowed.
- **Missing data is `null` and an explicit "no data"**, not `?? 0` and not an empty string (rule 2 in `CLAUDE.md`).
- **Signals:** `input()`, `output()`, `computed()`; `inject()` instead of constructor parameters; `OnPush` everywhere.
- **No zone.js:** `afterNextRender` instead of `setTimeout` for DOM work; timers through RxJS with `takeUntilDestroyed`; DOM queries only from the component's own element.
- **Templates:** `@if`/`@for`/`@switch`; `@for` with a meaningful `track` (tag name, id); no `!` and no `$any()`; angular-eslint accessibility rules.
- **Guard against repeated actions:** a button whose result arrives later (a command, stage 2+) stays disabled until the whole chain ends; it is re-enabled in `finalize`. A double click does not send two commands.
- **Tests — Vitest.** Mocks without `as`, so a stale field breaks compilation; observables are checked with `firstValueFrom`, not `expect` inside `subscribe`.
- **All component tests go through a harness** (`@angular/cdk/testing`, `ComponentHarness`). Every component that is tested or embedded in other tests has a `*.harness.ts` next to it: methods in the language of the screen (`getValue()`, `isUnreliable()`, `clickSelect()`), not selectors. Why: the test does not know the component's DOM — when the template changes, one harness is updated, not every test; a feature test reuses the harness of a nested `ui/` component; for UI kit components we use the library's own harnesses. Inside a harness, elements are found by `data-testid` (lowercase: that is how the browser stores it and what Playwright looks for by default; SVG preserves case, so other spellings are a trap), not by CSS classes. Pure functions, stores and parsers are tested directly, without a harness.
- **An Angular runtime report fails the test.** `apps/hmi/src/test-setup.ts` turns a `console.warn`/`console.error` carrying an Angular code (`NG0100`, `NG0956`, `NG04002`…) into a failure: Vitest does not print the console when its output is not a terminal, so in CI such a report would pass unseen. A test that provokes one on purpose stubs the console method.
- **A template has at most ten branches** (`@angular-eslint/template/cyclomatic-complexity`). Past that it is several components in one: a branch's markup moves into a child component.
- **Comments explain "why":** not a retelling of the code, not change history, not references to line numbers.
- **No `eslint-disable`:** if a rule is in the way, we discuss the rule.

## Accessibility (ADR-0016)

Target: **WCAG 2.2 AA** on every screen; HMI specifics and exceptions are in ADR-0016.

| WCAG rule | What it means in an HMI | How we do it |
| --- | --- | --- |
| 1.4.1 Colour is not the only cue | Red/green without shape is a hazard for colour-blind operators | Quality — dashed outline and "?", position — fill, alarm priority — text or icon |
| 1.4.3, 1.4.11 Contrast 4.5:1 (text) and 3:1 (components, graphics) | A grey ISA-101 screen easily fails contrast | Check every `--hmi-*` token when it is created |
| 2.3.1 No more than 3 flashes per second | Blinking alarms | Rate ≤ 3 Hz; no blinking under `prefers-reduced-motion` |
| 4.1.3 Status messages | Every telemetry update must not be announced | `aria-live` only for changes of state: connection, quality, new alarm |
| 2.1, 2.4.3, 2.4.7 Keyboard and focus | Operators work with the keyboard | Table, selection on the diagram, acknowledgement, "Select → Execute"; the command dialog uses the CDK `FocusTrap`, Escape cancels, focus returns |
| 1.1.1 Text alternative | A symbol on the diagram must "speak" | "Q1, circuit breaker, closed, data reliable" — from the same state function that draws the symbol |
| 2.5.8 Target size ≥ 24 × 24 px | Touch panels | For controls |
| 1.4.10 Reflow | A single-line diagram does not fit in 320 px | The WCAG exception for two-dimensional content: diagram and trends; all other screens reflow |

Verification: angular-eslint accessibility rules (templates) → harness tests check the accessible state, not only a CSS class → axe-core for pages (a dependency — with consent) → manually: keyboard only, VoiceOver, contrast. The manual pass is part of "done" for every screen.

## Colours and style (ISA-101)

- Normal is grey, a calm screen. Colour only for deviations and alarms.
- Our tokens: `--hmi-bg`, `--hmi-equipment`, `--hmi-energized`, `--hmi-deenergized`, `--hmi-alarm-high`, `--hmi-alarm-medium`, `--hmi-alarm-low`, `--hmi-quality-bad`, `--hmi-quality-uncertain`.
- Data quality is a separate cue (dashed outline, "?", a "stale" label), not only colour.
- Colour conventions for breaker position differ between countries and companies → the colour is configurable, and the position is duplicated by shape (filled / empty).

## Screen hierarchy (ISA-101) and build order

| Level | Screen in the project | When |
| --- | --- | --- |
| 4. Diagnostics | Tag table (Lab layer) | Stage 0 |
| 3. Equipment detail | Turbine or breaker faceplate | Stages 1–2 |
| 2. Unit control | Single-line diagram | Stage 2 |
| 1. Area overview | Wind farm and substation overview | After the diagram |

We build bottom-up.

## Tag table (stage 0)

Columns: tag, description, value, unit, quality, time, source (protocol and address). It is an engineering screen: it checks the whole data path and stays in the Lab layer for commissioning. Later: search, filter by quality, change highlighting, raw registers next to engineering values, virtual scroll.

Tag names: `Object.Parameter`, e.g. `WTG01.ActivePower`, `Q1.Position`.

## Mimic diagram (stage 2, ADR-0008)

- **The diagram is data:** `SchemeElement { id, kind, x, y, rotation, tags }` and `SchemeConnection { from, to, points }` from the `station-layout` endpoint.
- **Symbols are components** with an attribute selector on `<g>`: `g[hmi-breaker]`, `g[hmi-turbine]` (arbitrary HTML tags are not allowed inside SVG).
- **A symbol's state is a pure function** `(TagValue) → BreakerState`. Double-point position: 01 open, 10 closed, 00 intermediate, 11 faulty; plus quality.
- **Topology colouring:** graph traversal from the sources; we do not pass through an open breaker or a breaker with Bad quality. A `computed()` over switch positions, not over all measurements.
- **Control:** a click only selects → panel → "Select" → confirmation → "Execute" → wait for the position change from telemetry. The server checks interlocks; the UI shows why a command is refused.
- **Zoom and pan** through `viewBox`. The single-line diagram is for a large monitor; on a phone only the overview and alarms.
- Order: one line (busbar → breaker → turbine) from hard-coded JSON → state function + tests → colouring on the wind farm feeders → the 110/35 substation and control.
- An interactive example of the display logic: `docs/assets/hmi-mnemonic-demo.html`.

## Charts

- Chart.js from the earlier learning project is weak for live trends. Options: ECharts (has a Siemens iX theme), uPlot for heavy trends.
- Trend component (inspired by Ignition): several pens with separate axes, period selection, cursor, pen table (current/min/max), zoom and pan, annotations, min/max downsampling.

## UI kit

Decided after the skeleton: Siemens iX (`@siemens/ix-angular`, MIT, industrial style, themes for AG Grid and ECharts) or Angular Material / PrimeNG. Thanks to the wrappers the decision is reversible.

## Alarm list (stage 4)

The ISA-18.2 state model (active-unacknowledged, active-acknowledged, cleared-unacknowledged, normal; shelved), priority, a message "object + what happened + what to do", sorting by time, an alarm indicator in the header on every screen, a counter of manually substituted values.
