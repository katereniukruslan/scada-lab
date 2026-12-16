# 0014. Frontend architecture: typed folders, domains in core, enforced boundaries

- Status: Accepted; enforcement amended by ADR-0020 (the same folders as Nx libraries with tags, checked by `@nx/enforce-module-boundaries`), then by ADR-0021 (the folders stay in the app; the domain model moves to a framework-free library `libs/domain/<domain>`)
- Date: 2026-12-12

## Context

The Angular client grows from one table (stage 0) to dashboards, trends, protocol inspectors, a mimic diagram with telecontrol and an alarm list (stages 1–4). Without rules it turns into a web of cross-imports, the usual fate of long-lived frontends.

Constraints:

- The backend is a modular monolith with boundaries the compiler checks (ADR-0013). The frontend should follow the same idea, so one story covers both sides.
- Data quality must never be lost on the way to the screen: no `0` or empty string for missing data (CLAUDE.md, architecture rule 2).
- Library choices (UI kit, charts) are not final (ADR-0007).
- One developer, learning: rules must be few, the same at every level, and checked by a tool.

## Options considered

1. **Technical folders** (`models/`, `services/`, `components/`, `pages/`) — the previous `docs/frontend-architecture.md`. Simple, but says nothing about who may import whom, and `shared/` grows without limit.
2. **Feature-Sliced Design** (`app / pages / widgets / features / entities / shared`) — strict layers and a public API per slice, but its own vocabulary and tooling, and a weaker fit with Angular DI and lazy routes.
3. **Nx-style domain libraries** (domain / feature / ui / data-access / util as libraries) — strong boundaries, but needs a workspace tool we decided not to use (ADR-0012) and a build per library.
4. **Architecture types by role** (`core / layout / ui / pattern / feature`) with domains inside `core/` — Angular-native (standalone, lazy routes, injectors), one-way dependency graph, one sharing rule. Boundaries enforced by an ESLint plugin.

## Decision

Option 4, one Angular application in the standard `src/` layout.

### Folder types

```
src/app/
  core/        headless: models, server contracts, API, shared state; one folder per domain
    realtime/  shared infrastructure: SignalR connection, connection state, replay
    telemetry/ tag values and quality (client view of Acquisition's published language)
    station/   equipment and layout (later)
    operations/  commands, alarms (later)
  layout/      application shell: header, navigation, connection indicator
  ui/          presentational components: inputs and outputs only, no domain types
    charts/    chart wrappers (ADR-0007)
    mimic/     SVG symbols of the mimic diagram (ADR-0008)
  pattern/     embeddable use cases that fetch their own data: live-value, tag-inspector, operate-device
  feature/     lazy screens reached by a route
  app.routes.ts, app.config.ts
```

### Dependency rules

- Imports go one way: `feature → pattern → ui`, `feature | pattern | layout → core`, `ui → nothing of the app` except other `ui`.
- `core/` never imports `feature/`, `pattern/`, `layout/` or `ui/`. It hands data up as read-only signals and takes actions as method calls.
- **Domains in `core/` are independent**: `telemetry` does not import `operations`. Shared infrastructure lives in `core/realtime/`. Composition of domains happens only in `feature/` and `pattern/`.
- Each domain exposes a public `index.ts`; nothing outside the domain imports its internal files.
- Features never import each other.

### Sub-features ("fractal" features)

A large feature splits into lazy sub-features in its own folder (`feature/turbines/detail/`), usually one per navigation level; the levels follow the ISA-101 display hierarchy. The same rules repeat at each level: siblings are isolated, and code two siblings need moves **one level up**:

| Used by | Goes to |
| --- | --- |
| One feature or sub-feature | Stays inside it |
| Several sub-features of one parent | `feature/<parent>/` |
| Several top-level features | `ui/`, `pattern/` or `core/<domain>/` |

Nothing is extracted before a second consumer exists. Isolation beats DRY.

### Models, server contracts and state

| What | Where |
| --- | --- |
| Domain models (`TagValue`, `DataQuality`) | `core/<domain>/*.model.ts` |
| Server contract and its validation | `core/<domain>/`, two kinds (ADR-0015): REST — generated client in `generated/` (internal) + DTO → model mapping; SignalR — data arrives as `unknown`, a parser checks each field and builds the model; narrowing (`typeof`, small tested type guards) replaces assertions |
| HTTP and hub calls | `core/<domain>/*.api.ts` (wraps the generated service); the hub connection in `core/realtime/` |
| Shared server state (live values, connection) | Root singleton store in `core/<domain>/`, built on signals; one subscription per tag for the whole app (CLAUDE.md, architecture rule 5) |
| Feature state (filter, sort, selection) | Service provided in the feature's route `providers`; dies with the feature |
| Per-instance state of a pattern | Service in the component's own `providers` |
| Shareable view state (tab, filter) | Route query parameters |
| Display models (`ValueState`, table row) | Next to what renders them |

Missing data is `null` in models and is shown as missing; `ui/` receives display states (`reliable | questionable | unreliable`), never `DataQuality` (ADR-0007).

No state library: signals for state, RxJS for streams (hub messages), converted at the store.

### Enforcement and conventions

- `eslint-plugin-boundaries` checks the dependency rules, domain independence, the `index.ts` entry points and sibling isolation. `no-restricted-imports` keeps libraries in their folders (ADR-0007). License to be checked when the plugin is added (stage 0, week 3).
- Selector prefix `hmi-` for the whole client, engineering and lab screens included (`<hmi-live-value>`, `g[hmi-breaker]`, `[hmiTooltip]`), matching the `--hmi-*` CSS tokens.
- 4-space indentation in `frontend/`, like C#.
- Vitest as the unit test runner.
- No type assertions (`x as T`) anywhere, the parsers included: a parser narrows, it does not trust. `as const` is not an assertion of a type and stays allowed.
- Strict TypeScript and templates; style rules in `docs/frontend-architecture.md`, "Code style".

## Consequences

- Where new code goes is decided by one question (route? embeddable with own data? inputs only? headless?) and one rule (one level up on the second consumer).
- A feature is a black box: it can be rewritten or thrown away without touching the rest. Useful while the domain is still being learned.
- Lazy features and sub-features give bundle splitting for free; the overview screen does not load the protocol inspector.
- Same idea on both sides of the wire: boundaries checked by a tool (compiler on the backend, linter on the frontend), an anti-corruption boundary where data enters.
- Cost: some duplication until a second consumer appears; moving files when extracting; boundary rules to write once.
- For stage 0 the structure is small: `core/realtime/`, `core/telemetry/`, `layout/`, `ui/value-display`, `feature/tags/`. Patterns and sub-features appear from stage 1.
- Moving to an Angular workspace with `projects/` libraries is reconsidered only if a second application shares code (kiosk, separate replay demo) or a library is published.
- Verify: a deliberate import from one feature into another, from `ui/` into `core/`, and into a domain's internal file must each fail `npm run lint`.

## Deviations

- 2026-12-14 — **segments inside a domain of `core/`:** `model/` (our types and state), `api/` (the server: contract, generated client, schemas, wire → model mapping), `lib/` (pure functions over the model); `index.ts` exports models and the store, never `api/`. Not the Feature-Sliced layers rejected above — only its segment idea, inside one domain. Why: the boundary "only `api/` knows the server's shapes; `model/` never imports `api/`; Zod only in `api/`" becomes checkable by folder with `eslint-plugin-boundaries`. File names follow the Angular style guide: hyphens, named for their content, no type suffix except `.spec.ts`.
- 2026-12-14 — **the generated REST client is not in the domain folder:** it lives in the workspace library `frontend/projects/api-client` (ADR-0019); `core/<domain>/api/` is the only importer of `@scadalab/api-client/<domain>`. There is no `generated/` folder in `core/`.
- 2026-12-15 — **`core/realtime/` is renamed `core/scada-link/`** (`ScadaLink`, glossary: SCADA link): named by what it means to the operator, the browser's link to the SCADA server, not by the technique. What it will hold: more hubs (alarms, events), contract version checks, a silent link, the clock offset to the server. Not in it: the session (login, expiry — auth, stage 3, ADR-0010) and replay (a source of tag values: a `TELEMETRY_STREAM` implementation in `core/telemetry`). The shell reads `ScadaLink.state`, the worst of the open hubs, `null` while none is open; it no longer injects `TagStore`, which used to start telemetry on every screen. Its type is `ScadaLinkState` (was `ConnectionState`), the header part `scada-link-status`.
- 2026-12-15 — **meaning and transport split: `core/realtime/` again, and `core/scada-link/` as a domain.** The rename above put the transport inside one of its readers. Now `core/realtime/` is the infrastructure every domain uses: `RealtimeChannels`, an abstract class that is also the DI token (like Angular's `TitleStrategy`), with the shared logic (one channel per path, the open channels, `Liveness`, `LiveFeed<T>`); `SignalRChannels` in `realtime/signalr/` only connects; `provideRealtime()` picks it. `core/scada-link/` is a domain like telemetry: `ScadaLink.state` reads the open channels. A domain's port is `LiveFeed<Message>`: `TelemetryStream = LiveFeed<ParseResult<TagDelta>>`, so the port carries `liveness` (waiting, live, interrupted), not a transport state. Replay stays a `TELEMETRY_STREAM` implementation.
- 2026-12-15 — **a second shared infrastructure folder: `core/load-state/`.** Every store and resource gives the same "loading, ready, failed" (`LoadState<T>`), keeps the same rule for live data (once there is data, a failure never takes it back: `liveLoadState`) and the same words for a failure (`describeLoadError`); request–response sources are read from Angular `resource()` (`fromResource`). It is neither a domain nor a feature, so it is infrastructure like `core/realtime/`: it knows no domain, every domain may import it. Lint lists both in `INFRASTRUCTURE` (`frontend/eslint.config.mjs`); a new folder in `core/` is a domain unless it is added there. Rules for showing errors: `docs/frontend-architecture.md`, "Errors and loading".
- 2026-12-15 — **a state library after all: NgRx SignalStore in `core/`** (ADR-0026). "No state library" above is superseded: every store repeated loading, failure and clean-up by hand. `@ngrx/*` is allowed only in `core/`; the other layers read stores.
- 2026-12-15 — **`core/load-state/` is renamed `core/data-state/`**: `DataState<T>`, `liveDataState`, `describeDataError`, `DATA_MESSAGES`; the store feature is `withDataState()` (ADR-0026). "Data", not "load": a live store never loads again once it has data, and the state says what the screen can show. The component that renders it is `DataStateView` (`<hmi-data-state>`), so the type and the component keep one word.
- 2026-12-15 — **segments in every slice, not only in `core/` domains** (docs/frontend-architecture.md, "Segments inside a slice"): `model/`, `lib/`, `api/`, `config/`, `testing/`, each only when it has a file; components stay in their own folders in the slice's root, with no `ui/` segment (the word is the layer's; Angular's style guide also advises against folders by type). Lint: `lib/` imports neither `@angular/core` nor `@ngrx/*`. The full Feature-Sliced segments (with `ui/`, always present) were weighed and left for later: deeper paths and a name clash with the `ui/` layer.


## Amendment 2026-12-16

[ADR-0028](0028-frontend-data-flow.md) supersedes earlier placement rules. NgRx belongs in core or domain state segments. Features consume public domain APIs and keep view state in the URL or component. ConnectionStore belongs to core/channels.
