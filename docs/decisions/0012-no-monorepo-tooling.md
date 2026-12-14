# 0012. Monorepo without Nx or Turborepo

- Status: Accepted; the frontend part superseded by ADR-0020 (Nx for the frontend, 2026-12-14). The backend stays on native tools
- Date: 2026-12-12

## Context

One repository holds the simulator and the SCADA server (.NET), the Angular client, documentation and the Docker setup. Monorepo tools such as Nx and Turborepo promise task orchestration, build caching, "affected only" builds and module boundary checks.

What the repository actually contains, now and in the foreseeable stages:

- one .NET solution (`ScadaLab.slnx`) with a few projects; `dotnet build` already orders projects by their references and builds incrementally;
- one Angular application in the standard CLI layout (ADR-0014);
- one developer; CI that builds everything in minutes.

Learning goal: understand the native tools (`dotnet` CLI, MSBuild, Angular CLI, npm scripts) before adding a layer over them.

## Options considered

1. **Nx** — task graph, caching, affected builds, module boundaries (`enforce-module-boundaries`), generators. Strongest for many JS/TS apps and libraries. Adds its own configuration and conventions over the Angular CLI; .NET is outside its core and would need a plugin, so the main benefit would cover only the frontend half. Its boundary checks are already covered by `eslint-plugin-boundaries` (ADR-0014).
2. **Turborepo** — task runner and cache for JS packages. Does nothing for .NET; with one Angular app there is nothing to orchestrate.
3. **Native tools only** — `dotnet` for the backend, Angular CLI and npm scripts for the frontend, `docker compose` for the system, GitHub Actions with dependency caches for CI.

## Decision

Option 3. The monorepo is plain folders: `simulator/`, `scada/`, `tests/`, `frontend/`, `docs/`, with `ScadaLab.slnx` at the root and `frontend/package.json` for the client. No workspace tool on top.

## Consequences

- Fewer moving parts to learn and to explain; every command in `CLAUDE.md` is a native one.
- A backend change, the API contract (ADR-0015) and the client can change in one commit; no package versions between them.
- CI builds everything on every push; caching is limited to NuGet and npm caches in GitHub Actions.
- Frontend boundaries are enforced by ESLint (ADR-0014), backend boundaries by the compiler (ADR-0013), not by a monorepo tool.
- Revisit when one of these appears: a second frontend application sharing libraries with the first (kiosk, separate replay demo), CI regularly slower than about ten minutes, or a need for "affected only" builds.

## Deviations

- 2026-12-14 — **pnpm instead of npm** for `frontend/`. Not a layer over the native tools: the same `package.json` scripts and the same Angular CLI, run by another package manager. Why: pnpm's `node_modules` is strict, so code can import only the packages declared in `package.json` (no phantom transitive dependencies), which backs the rule "dependencies only with consent" and the library wrappers of ADR-0007; it also does not run the install scripts of dependencies unless allowed in `pnpm-workspace.yaml` (`allowBuilds`). Here `pnpm-workspace.yaml` holds those settings only; it does not make the repository a JS workspace. The version is pinned in `package.json` (`packageManager`, via corepack). Commands written as `npm run <script>` in other ADRs run as `pnpm <script>`. CI and the `web` Dockerfile (week 4) install pnpm through corepack.
