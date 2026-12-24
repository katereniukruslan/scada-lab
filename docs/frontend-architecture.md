# Frontend architecture

Angular 22: standalone, signals, zoneless, `OnPush`. Decisions: ADR-0014 (structure and boundaries), ADR-0007 (library wrappers by meaning), ADR-0006 (snapshot + deltas), ADR-0008 (mimic diagram), ADR-0016 (accessibility).

An Nx workspace (ADR-0020, ADR-0021): one Angular application `apps/hmi` with the folders below; libraries only for the generated client and the diagram engine (ADR-0036).

## Folder structure

```
apps/hmi/src/app/
  core/              shared application infrastructure
    browser/         wrappers of browser APIs that know nothing of the SCADA: storage, wake-ups (network back, page shown again)
    channels/        live channels to the SCADA server, the transport every domain uses; SignalR only in signalr/
      state/         includes ConnectionStore, the worst state of all open channels
    errors/          shared messages for HTTP and timeout failures
    navigation/      the screen the router shows: tab title, title and description for the shell (CurrentScreen)
  domain/            headless domain modules (ADR-0027)
    telemetry/       model/ (TagValue, DataQuality, device), state/ (TelemetryStore, sync), api/ (REST, SignalR adapters)
    lab/             the simulated turbines, through the Lab service (ADR-0035)
    station/         plant equipment and diagram (stage 2)
    operations/      commands, alarms (stages 2–4)
  layout/            frames around <router-outlet />, only frames: shell now; auth (stage 3), wall screen later
    main/            shell/, connection-status/, clock/, screen-title/, main.texts.ts
  ui/                standalone components only: inputs/outputs, no domain types, no services or providers
    value-display/   a value with unit and quality mark (stage 0)
    status-text/     a status in words with a level: normal, warning, critical (stage 0)
    charts/          chart wrappers (ECharts or uPlot)
  pattern/           shared presentation of application data (telemetry: a value, its quality, the state of the link)
  feature/           lazy screens for overview, the farm diagram and tags (stage 0)
  tmp/               throwaway screens outside the product (gallery: the styles and Angular Aria primitives); feature rules, nothing imports tmp/
  app.routes.ts, app.config.ts
libs/
  api/        generated REST client (ADR-0019), used only by domain/<name>/api/      @scadalab/api/<document>
  mimic/             the diagram engine (ADR-0036): topology/ (graph), scheme/ (layout), svg/ (<hmi-mimic>)     @scadalab/mimic
apps/hmi/src/styles/ the kit (ADR-0033): --hmi-* tokens, base, one CSS file per egui widget, in cascade layers
apps/hmi/public/fonts/ IBM Plex Sans and Mono with their OFL.txt
```

Each domain keeps its model, state and API together. See ADR-0027 for the boundaries.

### Segments inside a slice

A slice is one folder of a layer: a domain in `domain/`, a pattern, a feature. Its files sit in **segments by role**, the idea of Feature-Sliced Design's segments, not its layers (ADR-0014):

| Segment | What is in it | Rule |
| --- | --- | --- |
| `model/` | Types and pure functions | Domain models use plain TypeScript |
| `state/` | Reactive owners and sync in core and domain | NgRx only here |
| `api/` | the server: contract, schemas, wire → model mapping | only `api/` imports the generated client and Zod (lint) |
| `*.config.ts` | settings and timings | In the module root |
| `testing/` | fakes for specs | |
| a component's folder | its `.component.ts`, `.template.html`, `.style.css`, `.component.spec.ts` | in the slice's root, not in a `ui/` segment |
| the slice's root | `index.ts`, `*.routes.ts`, `*.provider.ts` and small functions with their tests | Respect import boundaries |

- **Segments are optional.** Small modules such as `core/errors/` and `core/navigation/` keep functions, types, services and tests together at the root. A service can use a signal without a separate `state/` folder. Keep segments where they enforce import boundaries, especially in `domain/`.
- **No `ui/` segment**: `ui/` is a layer that knows no domain, and a slice's components know it; one word must not have two rules. Angular's style guide also advises against folders by type (`components/`).
- A library adapter keeps its library's name (`core/channels/signalr/`): lint checks it by that path.
- [ADR-0028](decisions/0028-frontend-data-flow.md) defines state ownership. Keep transport ports inside domain API adapters.

### Where types and helpers belong

| Layer | Placement |
| --- | --- |
| `domain/<name>/` | Keep business types and pure rules in `model/`. They must work without Angular, transport or UI types. |
| `core/<name>/` | Use `model/` when infrastructure contracts and pure rules form a distinct group, as in `core/channels/model/`. Keep small modules such as navigation and errors flat. |
| `pattern/`, `feature/`, `layout/`, `ui/` | Keep presentation helpers with their consumers. |

**By fact, not in advance:** code moves to `pattern/` or `ui/` when a second screen uses it, and back to its feature when one user is left. Indicators and symbols are the exception: they are the basic kit and live in `ui/` from the start.

| Drawn element | What it is | Root | Place |
| --- | --- | --- | --- |
| Indicator | shows a number | its own `<svg>`, stands in HTML | `ui/<name>-indicator/` |
| Symbol | equipment on a diagram | `<g>`, placed by `libs/mimic` | `ui/symbols/<name>.symbol.ts`, with its ports |
| Control | what a person presses | HTML, not SVG | `ui/` |

A breaker on a diagram is a symbol, not a control: it shows the position that came from the field, a click only selects it (ADR-0008). A symbol gets a `NodeStatus`, never a tag. The scheme and the function from tags to states stay in the feature.

In `pattern/`, `feature/`, `layout/` and `ui/`, keep helpers and their tests beside the component that uses them. Place shared helpers at the nearest common module root. Avoid a separate `model/` folder in these layers.

Keep `ui/` flat with one folder per component and only `index.ts` at the root. The one exception is `ui/symbols/`: there will be many symbols, and its own `index.ts` keeps them out of the startup bundle, so `ui/index.ts` does not re-export them. A symbol is one file: template and `styles` inside, the look shared by all in `symbol.style.css`, taken with `styleUrl`; `styles` adds what is the symbol's own. Stylelint does not read CSS in TypeScript, so keep that part small. Put each component’s labels in its own `*.texts.ts` catalog. Keep component styles local and place shared classes and tokens in `apps/hmi/src/styles/` (one file per kit element).

The domain owns `DataQuality` and the UI owns `ValueState`. Only the presentation needs both, so the table between them, `VALUE_STATES`, lies in `pattern/telemetry`: Good → reliable, Uncertain → questionable, Bad → unreliable. `QUALITY_REASON_TEXTS` is the same kind of table, from a quality reason to the operator's words. Both are plain `Record`s, exported through `index.ts`: the type already demands an entry for every key, so there is no function around them and no test that repeats them.

### Which type to choose

| Question | Type |
| --- | --- |
| Can you navigate to it by URL? | `feature/` |
| Embedded in different screens and gets its own data from `domain/`? | `pattern/` |
| Embedded in different screens, data only through inputs? | `ui/` |
| No UI: data, logic, server communication? | `domain/<name>/` |
| A frame around the screens (header, navigation)? | `layout/`; a part only that frame uses lives inside it (`layout/<name>/`) |
| Needed by one screen only? | Inside that feature |

**Place it as precisely as possible.** A component goes to `ui/` only when it is generic **and** actually used in more than one place: one used only by a frame lives in that frame, one used only by one feature lives in that feature; it moves to `ui/` when a second user appears, not when one is expected. `ui/` and `layout/` hold standalone components, directives and pipes only; providers are wired in `app.config.ts`, the composition root (`provideDisplay()` from `core/theme`, ADR-0033). `layout/` may know app state from `core/` (the connection state, later the user): it says what that state means and shows it with `ui/` components.

A layout loads with its consumer. Today App imports the main Shell statically, so it loads at startup. A feature or route group can have its own frame in `layout/<name>/`. To keep it lazy, load the frame through `loadComponent` in the parent route and render child routes through `<router-outlet />`. Keep the frame out of startup imports.

## Dependency rules

```text
feature → pattern, ui, domain, core
pattern → ui, domain, core
layout  → ui, domain, core
domain  → core
```

- Dependencies point down only. `core/` does not import `feature/`, `pattern/`, `layout/`, `ui/`: data goes up as signals (read-only), calls go down as methods.
- Domains are independent. Compose them in `feature/` and `pattern/`. Infrastructure in `core/` cannot import domains.
- Slices of `core/` may depend on each other, as infrastructure does (`core/theme` keeps the theme through `core/browser`), but only through the other slice's `index.ts` (ESLint) and without cycles (madge, `pnpm check:cycles`).
- **`index.ts` only at a boundary with a public API:** each `domain/<name>/`, `core/<folder>/`, `feature/<name>/` (its routes only), `pattern/<name>/`, one for the whole `ui/` and one for `ui/symbols/`. Every slice of `core`, `domain`, `pattern` and `feature` has one: `pnpm check:agents` fails on a slice without `index.ts`. Not in a component's folder inside a feature: nothing outside imports it, so a barrel there hides nothing and invites import cycles.
- A domain exposes only `index.ts`; nobody reaches into its internal files from outside (like `internal` in C#, ADR-0013).
- Features do not import each other.
- `ui/` knows no domain types: it receives `state: 'reliable' | 'questionable' | 'unreliable'`, not `DataQuality`. The translation is in `pattern/` (`VALUE_STATES` in `pattern/telemetry`): `core/` may not import `ui/`, so a domain cannot return a `ui` type.
- Import shared UI components and utilities through `app/ui/index.ts`. The kit is CSS classes on native elements (`class="hmi-button"`), written in templates. Approved Angular Aria and CDK entry points are imported directly by the presentation layers, without a re-export (`approvedAngularUi` in `eslint.config.mjs`, ADR-0033).

Nx checks project imports. `pnpm build` runs lint first (`dependsOn` in `apps/hmi/project.json`), so a forbidden import does not build; `pnpm start` does not lint, the editor shows it there. ESLint checks static imports within the app, including domain and UI public entry points, HTTP clients, the approved Angular Aria and CDK entry points and NgRx placement. A domain API adapter imports only its own generated client (`domain/lab/api/` → `@scadalab/api/lab`); `@scadalab/api` itself, with `provideApi`, is for `app.config.ts`. Zod is for domain API adapters too. SignalR stays in core/channels/signalr.

Wrappers are by meaning, not by component (ADR-0007): a value with quality, charts, transport. Buttons, fields and dialogs keep the kit's tags and API, imported into TypeScript through `app/ui/index.ts`.

## Sub-features (the "fractal" structure)

A large feature is split into lazy sub-features in its own folder, usually by navigation level (which are also the ISA-101 levels). The same rules hold at every level: siblings are isolated, shared code moves **one level up**.

| Used by | Where it goes |
| --- | --- |
| One feature or sub-feature | Stays inside |
| Several sub-features of one parent | `feature/<parent>/` |
| Several top-level features | `ui/`, `pattern/` or `domain/<name>/` |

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
| Domain types and behavior | `domain/<name>/model/` (plain TypeScript). Synchronization lives in `state/`. |
| Server contract and its validation | `domain/<name>/`, two kinds (ADR-0015). REST: a client generated from OpenAPI into the library `@scadalab/api/<domain>` (ADR-0019), imported only by `api/`, + DTO → model mapping. SignalR: data arrives as `unknown`, a Zod schema checks every field and the parser builds the model; tests follow a table of examples. No `as` |
| HTTP and live calls | `domain/<name>/api/`; live channels come from `core/channels/` (`ChannelRegistry`) |
| Shared server state | A root `signalStore` in `domain/<name>/state/`; one subscription per tag for the whole application |
| Feature state | Applied filters, sort order and page in the URL. Local signals for drafts. Optional component service for coordination. |
| Pattern instance state | A service in the component's own `providers` |
| State for a link (tab, filter) | Route query parameters |
| View models (`ValueState`, a table row) | Next to whoever renders them |

Use SignalStore for event-driven state and recovery. Expose read-only signals and methods. Features use a component or component service for orchestration (ADR-0028).

**Wire contracts** stay in domain API adapters. Screens import the domain index. The app root registers providers.

### Telemetry in stage 0

```
apps/hmi/src/app/domain/telemetry/
  index.ts                       public types, functions, store and provider
  model/tag.ts                   TagValue, TagSnapshot, TagDelta, DataQuality, QualityReason
  state/telemetry-sync.ts          snapshot + sequence + deltas as pure functions: startSync, receiveDeltas, receiveSnapshot (ADR-0006)
  model/device.ts                  deviceOf, groupByDevice: the device from a tag's name
  api/telemetry-stream.ts      TelemetryStream = LiveFeed<ParseResult<TagDelta>>
  api/telemetry.token.ts       InjectionToken for the live stream
  state/telemetry.store.ts       feeds the domain's sync, requests snapshots it asks for; signals for the screens
  api/                           the only place that knows the server's shapes; Zod only here
    tag.schema.ts                Zod Mini schema for the hub message, wire types; unknown → model; fails at the boundary
    telemetry.mapper.ts          wire → model for both transports (REST DTO, hub message)
    telemetry.api.ts             GET /api/v1/tags through @scadalab/api/telemetry (ADR-0019); DTO → model
    live-telemetry-stream.ts     the stream over its live channel: open('/hubs/telemetry').feed('TagsChanged', parse), subscribed to the topic `all`
    telemetry.provider.ts        both transports for app.config.ts
apps/hmi/src/app/core/channels/
  state/channel-registry.ts     channel registry and reactive feeds
  signalr/signalr-channels.ts    SignalRChannels: one hub connection per channel, no retries for now; the only SignalR import
  channel.config.ts             ChannelConfig (ping, silence limit, request limit, retries), ADR-0025 defaults, CHANNEL_CONFIG token
  channels.provider.ts           provideChannels(overrides?): the config + { provide: ChannelRegistry, useClass: SignalRChannels } — replace the transport here
  testing/fake-channels.ts       channels without a network, for specs
  model/channel.ts               channel and feed contracts
  state/connection.store.ts      ConnectionStore: `state` = the worst open channel, null while none is open; reads, opens nothing
  model/channel-state.ts         ChannelState, CHANNEL_STATES
  model/worst-of.ts                worstOf(): the worst of the channel states
apps/hmi/src/app/pattern/telemetry/
  index.ts                         TagValueDisplay, telemetryStatus, QUALITY_REASON_TEXTS, VALUE_STATES
  telemetry.texts.ts               operator text and quality reason labels
  telemetry-status.ts              the one message of a screen with live data
  tag-value-display/
    tag-value-display.component.ts                  TagValue → ValueDisplay inputs
  value-state.ts                   DataQuality → ValueState
```

Live flow: server → domain API → TelemetryStore → TagsScreen → TagValueDisplay → ValueDisplay.

### Transport

```ts
// core/channels: one shape for every live stream, no transport type in it
export interface LiveFeed<T> {
  readonly liveness: Signal<Liveness>;                   // waiting | live | interrupted (later: replay)
  readonly connected: Observable<void>;                  // each (re)connect: the reader starts over (ADR-0006, step 4)
  readonly messages: Observable<T>;
}

// domain/telemetry: the live half; the snapshot half is TelemetryApi (REST). TelemetryStore depends on both, never on SignalR.
export type TelemetryStream = LiveFeed<ParseResult<TagDelta>>;   // a malformed message is a failed parse: reported to the ErrorHandler and shown on screen
export const TELEMETRY_STREAM = new InjectionToken<TelemetryStream>('TelemetryStream');

// provideTelemetryApi(); provideChannels() picks the transport behind ChannelRegistry
{ provide: TELEMETRY_STREAM, useFactory: liveTelemetryStream }
```

Reconnecting: a lost channel stays `disconnected` until the network is back, the page is shown again or reloaded; a failed snapshot waits for the next connection. No retries until their strategy is decided (`docs/open-questions.md`); `reconnecting` is not used meanwhile. While the store resynchronises, the screens keep the last values. A silent server counts as lost after 10 s, an attempt to connect gives up after 5 s, so a hung server is not shown as `Connected` or `Connecting…` (ADR-0025).

Replay mode is for the static demo on GitHub Pages: the same two ports (`TELEMETRY_STREAM` and the snapshot) served from a recorded file.

## Errors and loading

**Places come from above (ADR-0037).** The shell, the frame and the screen define the grid; a component fills the place it is given: no outer margin on `:host` (stylelint), no outer size of its own, nested rows through `subgrid`. New data never moves what is already on the screen.

A **state** is shown where it lives and stays while it lasts; only an **event** may be a toast. An operator who looked away must still see that data is missing: a toast that faded is a missed "no data".

| What happened | State or event | Where it is shown |
| --- | --- | --- |
| No link from the browser to the SCADA | state | the header (`ConnectionStore`), always |
| A screen's data not loaded yet, or failed | state | in the status line of the screen (`<hmi-screen-frame>`); the structure stands below it, values on their way are "…" |
| Data here but not live, or a source is silent | state | in the same status line; the last values stay (AGENTS.md, rule 2) |
| Bad quality of a value | state of the value, not an error | at the value (`pattern/telemetry`) |
| Result of an operator action (command, acknowledgement) | event and state | in the action's dialog and the event log; a toast only in addition (stage 2) |
| A small confirmation (copied, exported) | event | a toast (a popover of the kit, when the first one is needed) |
| A programming error | event | the global `ErrorHandler`: log, a general message |
| A process alarm | neither: the alarm system (ISA-18.2) | the alarm list and the counts in the header (stage 4) |

**Telemetry (ADR-0028).** TelemetryStore owns the sync phase, previous snapshot and error. The header reports transport connectivity. A screen reads computed signals and chooses the presentation.

- Wrap the content of a screen with live data in `<hmi-screen-frame [status]="status()">` with `status = telemetryStatus()`: error, loading, not live or a silent source, one at a time. The line stands at the bottom and stays in view; the frame never hides the content. Put `[class.hmi-stale]="store.isStale()"` on the part with live values, not on controls.
- `hasData()` means a snapshot exists. An empty successful snapshot shows EmptyState.
- When data exists but `isLive()` is false, keep the last values and warn above them. Only a connected stream and a synchronized sequence make the values live. The server still owns tag quality.
- `core/errors` translates HTTP failures and timeouts into messages. UI components accept a message and have no dependency on the store.
- For a parameterized read, the domain exposes an rxResource factory in state/. The feature passes a typed query signal from validated URL parameters. The server handles search, filters, sorting and pagination.

## Code style

Format: "rule → why".

- **File naming uses `<name>.<role>.<extension>` when the role adds useful meaning.** Hyphens separate words in the name; a dot separates the name from a meaningful framework or architecture role. Examples: `.component.ts`, `.directive.ts`, `.pipe.ts`, `.guard.ts`, `.interceptor.ts`, `.provider.ts`, `.token.ts`, `.api.ts`, `.schema.ts`, `.mapper.ts`, `.store.ts`, `.config.ts`, `.constants.ts`, `.texts.ts`, `.routes.ts`. Keep descriptive names without generic role suffixes when they communicate the responsibility better (`telemetry-stream.ts`, `retry-policy.ts`). Do not add generic `.service.ts`, `.type.ts`, `.interface.ts`, `.class.ts`, `.utils.ts`, `.helpers.ts` or `.model.ts`. Why: role suffixes help locate framework and boundary files, while subject names keep domain responsibilities clear.
- **Component assets use explicit suffixes.** Use `.component.ts`, `.template.html`, `.style.css`, and append `.spec.ts` to the full source name for tests (for example `lab.api.spec.ts` or `shell.component.spec.ts`). `.template.html` and `.style.css` are naming conventions; the extensions already identify their formats. Generated files keep the generator's names and are changed only by regenerating them.
- **Component files.** Use `templateUrl` for markup and `styleUrl` for CSS. One or two lines of markup may stay inline. Keep even short styles in CSS files so `pnpm format:styles` and `pnpm lint` cover them.
- **One folder per component.** Give the entry screen and each child component their own folder, such as `feature/overview/overview-screen/` and `feature/overview/turbine-tile/`. Keep component code, template, styles and tests together. The feature root holds routes, index.ts and feature-level functions with their tests. This also applies to layout and pattern components. The root App and test fixtures are exceptions.
- **UI text.** Keep English copy and accessible labels in a local `*.texts.ts` catalog. Only route metadata belongs in `route.texts.ts`. Shared telemetry copy lives in `pattern/telemetry`. Format a complete message with a function when it has parameters. Keep category keys, URLs and tag identifiers stable across languages. Check future catalogs against their English counterparts with e.g. `satisfies typeof TAGS_TEXTS`. Language selection is pending.
- **Other file conventions.** Use `*.texts.ts` for UI copy (`TAGS_TEXTS`, exposed as `texts`) and `*.routes.ts` for route definitions. Directory names and role suffixes may coexist when each adds useful context. Generated files keep the generator's names and are changed only by regenerating them.

- **Prefix `hmi-`** for the whole client, including engineering and lab screens: `<hmi-tag-value-display>`, `g[hmi-breaker]`, directives `[hmiTooltip]`. Matches the `--hmi-*` tokens and does not depend on the project name. Set in `angular.json` → `prefix`, ESLint `component-selector` / `directive-selector`.
- Use four spaces for TS, HTML and CSS under apps/*/src and libs/*/src. Run `pnpm format` in frontend/ and verify with `pnpm lint`. Prettier groups imports by origin. Keep side-effect imports in execution order. ESLint separates adjacent groups of injected dependencies, bindings, state and computed values and methods. Separate sibling @if and @for blocks from adjacent elements with a blank line. Keep consecutive @let declarations together with the following block or element. Keep related fields together. Add a blank line manually where a change of purpose is only clear from the content.
- **Strictness:** `strict` in TypeScript; `strictTemplates`, `strictStandalone`, `strictInputAccessModifiers`, `typeCheckHostBindings`, extended diagnostics as errors; `typescript-eslint` `strict` and type-checked sets; `explicit-member-accessibility` (like access modifiers in C#).
- **No `as`, parsers included:** `as` means "trust me", and a parser trusts nothing — it narrows the type with checks. Otherwise the contract can be "fooled", and the error surfaces far from its cause. `as const` is not a cast and is allowed.
- **A `switch` over a union names every member, without `default`** (lint: `switch-exhaustiveness-check`): when the server adds a member (a new `QualityReason`), the lint fails at every place that does not handle it yet. A `default` would hide it; a `switch` over an open type (`string`, `number`) must have one.
- **Missing data is `null` and an explicit "no data"**, not `?? 0` and not an empty string (rule 2 in `AGENTS.md`).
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

- **The engine is `libs/mimic`** (ADR-0036): graph → layout → SVG. It knows no tags; a pure function beside the diagram (`feature/fault-injection/farm-diagram`) turns tags into element states by id.
- **The diagram is data:** `SchemeNode { id, kind, x, y, length? }` and `SchemeLink { id, from, to, bends }`, an end is `{ node, port? }`; from the `station-layout` endpoint later, a constant now. `linkLines()` computes the lines from the ports of the symbols, `schemeProblems()` says what is wrong with a scheme.
- **Symbols are components** given to `<hmi-mimic>` by kind (`MimicSymbols`), with an attribute selector on `<g>`: `g[hmi-turbine-symbol]`, `g[hmi-busbar-symbol]` (arbitrary HTML tags are not allowed inside SVG).
- **A symbol's state is a pure function** `(TagValue) → BreakerState`. Double-point position: 01 open, 10 closed, 00 intermediate, 11 faulty; plus quality.
- **Topology colouring:** `reach()` from the sources answers `yes`, `no` or `unknown`; behind a breaker with Bad quality it is `unknown`, never "off". A `computed()` over switch positions, not over all measurements.
- **Control:** a click only selects → panel → "Select" → confirmation → "Execute" → wait for the position change from telemetry. The server checks interlocks; the UI shows why a command is refused.
- **Zoom and pan** through `viewBox`. The single-line diagram is for a large monitor; on a phone only the overview and alarms.
- Order: one line (busbar → breaker → turbine) from hard-coded JSON → state function + tests → colouring on the wind farm feeders → the 110/35 substation and control.
- An interactive example of the display logic: `docs/assets/hmi-mnemonic-demo.html`.

## Charts

- Chart.js from the earlier learning project is weak for live trends. Options: ECharts, uPlot for heavy trends.
- Trend component (inspired by Ignition): several pens with separate axes, period selection, cursor, pen table (current/min/max), zoom and pan, annotations, min/max downsampling.

## UI kit

Decided in ADR-0033 (2026-12-21): Angular Aria for behaviour and our own egui-style CSS kit in `apps/hmi/src/styles`; it replaced Siemens iX (ADR-0022).

## Alarm list (stage 4)

The ISA-18.2 state model (active-unacknowledged, active-acknowledged, cleared-unacknowledged, normal; shelved), priority, a message "object + what happened + what to do", sorting by time, an alarm indicator in the header on every screen, a counter of manually substituted values.
