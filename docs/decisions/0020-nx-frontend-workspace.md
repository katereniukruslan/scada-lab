# 0020. Nx for the frontend: the ADR-0014 architecture as tagged libraries

- Status: Accepted
- Date: 2026-12-14
- Supersedes in part: ADR-0012 (no Nx for the frontend). Amends: ADR-0014 (boundaries enforced by Nx instead of `eslint-plugin-boundaries`; folders become libraries), ADR-0019 (the API client becomes an Nx library), ADR-0007 (how the third-party import rule is checked)

## Context

ADR-0012 rejected Nx: one Angular app, nothing to orchestrate, boundaries planned with `eslint-plugin-boundaries` (ADR-0014).

A new argument, not weighed in ADR-0012: **Nx is a common requirement in Angular job postings** in the target market. The project is a portfolio piece (ADR-0017); working Nx experience in it is part of the goal.

The moment is cheap: the frontend has the app shell and six files in `core/telemetry`; `eslint-plugin-boundaries` is not installed yet.

The architecture itself is not in question: ADR-0014 stays as it is (types `core / layout / ui / pattern / feature`, domains in `core/`, segments `model/ api/ lib/`, dependencies only downward, `ui` knows no domain types, features never import each other). Only the mechanism that enforces it changes.

### Facts checked (2026-12-14)

Sources: the npm registry and the published contents of `nx`, `@nx/angular`, `@nx/eslint-plugin` 24.1.1 (unpacked and read, not run); a trial `nx init` on a copy of `frontend/`; nx.dev pages for these topics returned 404 on that date.

| Fact | Evidence |
| --- | --- |
| Latest Nx is 24.1.1, MIT | npm |
| Angular 22 supported; an Angular 23 upgrade waits for Nx | `@nx/angular` peer `@angular/build >= 20.0.0 < 23.0.0` |
| ESLint 10, TypeScript 6, Vitest 5, Vite 8 supported | peers of `@nx/eslint-plugin`, `@nx/eslint`, `@nx/vitest`, `nx` |
| Boundary rule supports `depConstraints` with `sourceTag`, `onlyDependOnLibsWithTags`, `notDependOnLibsWithTags`, `allowedExternalImports`, `bannedExternalImports`, and reports "Static imports of lazy-loaded libraries are forbidden" | `@nx/eslint-plugin/dist/src/rules/enforce-module-boundaries.js` |
| Libraries are non-buildable by default; unit tests of a non-buildable Angular library default to `vitest-analog` (AnalogJS); the Angular CLI unit-test builder needs a buildable library | `@nx/angular` library generator schema, option `unitTestRunner` |
| No Module Federation `host`/`remote` generators in `@nx/angular` 24.1.1 | its `generators.json` |
| `nx init` keeps the Angular CLI layout (`angular.json` → `project.json`), installs `nx`, `@nx/angular`, `@nx/workspace` and `@angular-devkit/core`, `@angular-devkit/schematics`, `@schematics/angular`; `pnpm lint/test/build` stay green | trial run on a copy |
| `nx init` can write AI agent instructions (`--aiAgents`, choices include `claude`) | `nx init --help`; run with `--aiAgents none` |
| Usage analytics only with consent (`"analytics": true` in `nx.json`); Nx Cloud blocked by `"neverConnectToCloud": true` and `NX_NO_CLOUD=true` | `nx/dist/src/utils/analytics-enabled.js`, `nx/schemas/nx-schema.json` |

## Options considered

1. **Keep ADR-0012/0014 as they are** — folders, `eslint-plugin-boundaries`. Fewest tools; no Nx experience.
2. **Nx with the folder layout unchanged** (`nx init` only) — Nx runs and caches the CLI targets; boundaries still by folder; `enforce-module-boundaries` unused.
3. **Nx with the ADR-0014 folders as tagged libraries** — same architecture; each folder becomes a library; `@nx/enforce-module-boundaries` checks the ADR-0014 rules, including lazy loading.
4. **Nx with a different architecture** (the Nx/DDD split by bounded context with `domain` / `data-access` / `feature` / `ui` per context) — discussed on 2026-12-14 and deferred: with one domain in stage 0 the questions it answers (shared kernel or published language, where shared types live) are not real yet. Revisit in stage 2 with the second domain (`docs/open-questions.md`).

## Decision

Option 3. `frontend/` becomes an Nx workspace; the .NET backend stays outside Nx (ADR-0012 holds for it).

### Layout

```
frontend/
  apps/hmi/                type:app                       bootstrap, app.config, routes
  libs/
    core/telemetry/        type:core     scope:telemetry  model/ api/ lib/ (ADR-0014)
    core/realtime/         type:core     scope:shared     SignalR connection, connection state
    layout/                type:layout                    header, navigation, connection indicator
    ui/                    type:ui                        presentational components, --hmi-* tokens
    pattern/<name>/        type:pattern                   live-value first
    feature/<name>/        type:feature                   tag-table first; lazy
    api-client/            type:api-client scope:shared   generated REST client (ADR-0019), buildable
```

A library is created when its first code appears.

### Rules (the ADR-0014 dependency rules as tags)

| Source | May depend on |
| --- | --- |
| `type:app` | everything below; `feature` only lazily (checked by the rule) |
| `type:feature` | `pattern`, `ui`, `core` — not another `feature` |
| `type:pattern` | `ui`, `core` |
| `type:layout` | `ui`, `core` |
| `type:ui` | `ui` only |
| `type:core` | `core`, `api-client` |
| `type:api-client` | nothing of the app |

- Domain independence: `scope:telemetry` may depend only on `scope:telemetry` and `scope:shared`.
- Third-party packages (ADR-0007): `bannedExternalImports` per tag, e.g. `@microsoft/signalr` only in `core/realtime`.
- What tags cannot see (folders inside a library, entry points of a library) stays with `no-restricted-imports`: `model/` never imports `api/`; only `core/telemetry` imports `@scadalab/api-client/telemetry`.

### Settings

- `nx.json`: `"analytics": false`, `"neverConnectToCloud": true`, `"defaultBase": "main"`.
- `nx init --interactive=false --nxCloud=false --aiAgents none`; the `nx` postinstall stays denied in `pnpm-workspace.yaml` (it only checks the platform and updates an Nx Cloud client).
- Nx packages at exact versions, added with consent at each step.
- `pnpm start | build | test | lint` stay the entry points and call `nx`; `dependsOn: ["^build"]` builds `api-client` first.
- `api-client` stays buildable with its own strict `tsconfig` (ADR-0019).

## Consequences

- The ADR-0014 rules are checked by one tool; a forbidden import breaks `pnpm lint` (the stage 0 check stays).
- `nx graph` gives the architecture picture for the README.
- One more layer over the Angular CLI: `nx migrate` at upgrades; an Angular major waits for Nx.
- Open: unit tests in non-buildable libraries. First try the app's Angular CLI unit-test builder for library specs (no new package); otherwise `vitest-analog` (with consent). Recorded under Deviations.
- `docs/frontend-architecture.md`, `CLAUDE.md` and `COMMANDS.md` change with the migration steps.
- Micro-frontends are not part of this decision.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.
- 2026-12-14, **step 2 (layout), verified.** `nx g @nx/workspace:move` moved the app to `apps/hmi` (project `hmi`, output `dist/apps/hmi`) and turned the root `tsconfig.json` into `tsconfig.base.json`, but put the strictness flags into the app's `tsconfig.json` only and dropped the comments: all flags moved back into `tsconfig.base.json`, so every library of ours inherits them. `proxy.conf.json` moved to `apps/hmi/` by hand; the generator also added `apps/hmi` to `pnpm-workspace.yaml` packages, removed again. The generator refused to move `api-client` (its path alias points to `dist/`, ADR-0019), so it was moved to `libs/api-client` by hand; regeneration there gives identical files. Nx infers a project `scadalab` from the root `package.json` with the npm scripts as targets (`nx run-many -t test` would call `pnpm test` → `nx test hmi` again): `"nx": { "includedScripts": [] }` leaves it without targets. Tags so far: `hmi` `type:app`; `api-client` `type:api-client`, `scope:shared`.
