# 0021. Frontend: ADR-0014 folders inside the app, pure domain libraries in Nx

- Status: Accepted; a third kind of library (a third-party adapter, `libs/ui-kit`) added by ADR-0022 and removed by ADR-0033
- Date: 2026-12-14
- Amends: ADR-0020 (layout and rules: the ADR-0014 layers are folders of `apps/hmi`, not libraries), ADR-0014 (the domain model of `core/<domain>/model/` moves to a framework-free library)

## Context

ADR-0020 turned every ADR-0014 layer into an Nx library. In steps 3a–3b (ADR-0020, Deviations) this gave six projects for one application with a few hundred lines of code:

- every library needs its own `project.json`, `tsconfig` files, ESLint config and path alias;
- the generators changed `package.json`, `tsconfig.base.json` and `nx.json` without asking each time;
- the layers (`ui`, `pattern`, `layout`, `feature`) are Angular code used only by this one app, so making them libraries adds configuration but no reuse.

What Nx enforces well is a rule between projects: "this library may not import that". The one rule of that kind worth a project boundary here is **the domain does not depend on the framework**: the same idea as the backend, where `ScadaLab.Acquisition` hides its protocol library behind ports (ADR-0013) and the domain logic is testable without ASP.NET.

Nx stays (ADR-0020): it is also a learning and portfolio goal. This decision changes only what becomes a library.

## Options considered

1. **Keep ADR-0020 as is** (every layer a library). Pros: all ADR-0014 rules checked by tags. Cons: the cost above, growing with every pattern and feature library.
2. **ADR-0014 folders in the app, pure domain in libraries.** Pros: one Angular project, folders as in ADR-0014 (Trajan's layout); domain code checked to be framework-free by `bannedExternalImports`; domain tests are plain function tests. Cons: the folder rules inside the app need `no-restricted-imports` (tags do not see folders); in stage 0 the domain library is small.
3. **Leave Nx (ADR-0020, option 2: Angular CLI + `eslint-plugin-boundaries`).** Pros: the simplest tooling. Cons: drops the Nx learning goal; the framework-free domain is a convention, not a check.

## Decision

Option 2.

```
frontend/
  apps/hmi/src/app/            type:app       ADR-0014 folders (Trajan): Angular, transport, screens
    core/telemetry/            store (signals), api/ (Zod schemas, wire mapping, REST)
    core/realtime/             SignalR connection, ConnectionState
    layout/  ui/  pattern/  feature/
  libs/
    domain/telemetry/          type:domain  scope:telemetry   pure TypeScript: TagValue, DataQuality,
                                                              snapshot + sequence + deltas (ADR-0006)
    api-client/                type:api-client                generated REST client (ADR-0019)
```

- **A domain library holds** models, value objects and pure rules (functions over our types). **It never holds** Angular, RxJS, signals, Zod, SignalR, `fetch` or the generated client: that is infrastructure and lives in the app's `core/<domain>/`.
- **Rules between projects (Nx tags):** `type:app` → `type:domain`, `type:api-client`; `type:domain` → `type:domain` of the same scope only; `type:api-client` → nothing. `bannedExternalImports` for `type:domain`: `@angular/*`, `rxjs`, `zod`, `@microsoft/signalr`.
- **Rules between folders of the app** (ADR-0014: dependencies point down, `ui` knows no domain types, features never import each other, only `core/realtime` uses SignalR, Zod only in `core/<domain>/api/`, the client only in `core/<domain>/api/`) are checked by `no-restricted-imports` per folder in `frontend/eslint.config.mjs`. No new package.
- A new domain library is created when a domain's first pure logic appears (`domain/station`, `domain/operations` in stages 2–4).

## Consequences

- One Angular project: the generator side effects of ADR-0020 (Deviations) do not repeat for every new screen.
- The framework-free domain is a lint error, not a convention; `nx graph` shows the domain beside the app.
- The folder rules are path patterns in ESLint: less precise than tags (a relative import is matched by its path), checked by a forbidden-import probe in the step that writes them.
- `ui/` may now import nothing of the domain at all, not even types: it already receives view types only (ADR-0014).
- Steyer's per-context split ("data-access" libraries per bounded context) is still deferred to stage 2 (ADR-0020, option 4; `docs/open-questions.md`).
- `docs/frontend-architecture.md`, `CLAUDE.md` (frontend rules) and `docs/plan/stage-0.md` describe this layout.

## Deviations

- 2026-12-14, **step 3c (the rules), verified with probes.** 14 temporary imports, each reverted: 11 forbidden ones fail `pnpm lint` (domain → `@angular/core`, `zod`, the client; `ui` → `core`, domain types; app root → a feature statically; `pattern` → Zod; `feature` → the client, `layout`; `core/realtime` → a domain; `core/telemetry` outside `api/` → Zod), 3 allowed ones pass (`core/telemetry/api` → the client, `feature` → `pattern`, `feature` → domain). Not yet provable: "features never import each other" and "domains are independent" — the groups are built from the folder list when lint starts and have nothing to forbid with one feature and one domain.
  - **The client is not checked by Nx.** The alias `@scadalab/api-client/*` points into `dist/` (ADR-0019); Nx maps `dist/` to the root project (`package.json`, root `.`) and reported even the allowed import as "Imports of apps are forbidden". The alias is in `allow` of `@nx/enforce-module-boundaries`; who may import the client is checked by `no-restricted-imports` (app folders and `libs/domain/**`).
  - **`basePath` on the folder groups.** Nx runs `eslint .` inside each project, so globs were read relative to `apps/hmi` and matched nothing (the first probe run passed every forbidden import). Each group sets `basePath` to the workspace root (ESLint 10 accepts an absolute path).
- 2026-12-15 — `core/realtime/` is now `core/scada-link/` (ADR-0014, Deviations); the ESLint group follows the folder, probes re-run: a domain import and a SignalR import outside it both fail.
- 2026-12-15 — `core/realtime/` is back as the infrastructure folder, `core/scada-link/` is a domain (ADR-0014, Deviations); ESLint: SignalR only in `core/realtime/signalr/`. Probes: SignalR in `realtime/` outside `signalr/`, SignalR in `scada-link/`, `realtime/` importing `scada-link/`, `scada-link/` importing `telemetry/` — all four fail.
- 2026-12-15 — **the domain library moved back into the app.** `libs/domain/telemetry` became `core/telemetry/model/` (`tag.ts`, `tag-messages.ts`, was `telemetry-stream.ts`) and `core/telemetry/lib/` (`telemetry-sync.ts`, `device.ts`). Why: one domain in two places (types and sync in `libs/`, store and API in `core/`) was hard to follow, and the slice segments (ADR-0014, Deviations) now give the same split inside one folder. What was lost: Nx `bannedExternalImports` for `type:domain`; lint now keeps `@angular/core` and `@ngrx/*` out of `lib/`, and Zod, the client and SignalR out of the domain outside `api/`, but RxJS is allowed in `lib/`. A domain library comes back if a second consumer outside Angular needs the model (a Node tool, the scenario runner). Removed: the project, its tsconfig alias, the `type:domain` and `scope:telemetry` constraints, the `ui/` rule against `@scadalab/domain/*` (`ui/` may not import `core/` anyway). Checked: lint, 120 tests (the domain specs ran in `hmi` before too).
