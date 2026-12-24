# 0019. Angular API client: openapi-generator, built as a workspace library

- Status: Accepted
- Date: 2026-12-14
- Amends: ADR-0015 (items 4 and 5, phasing), ADR-0014 (where the generated client lives)

## Context

ADR-0015 chose code-first OpenAPI and a generated Angular client, but left the generator and its place for stage 1: generated code in `frontend/src/app/core/<domain>/generated/`, candidates `ng-openapi-gen`, `@hey-api/openapi-ts`, `orval`, and `openapi-generator` only if they fail, because it needs Java.

The frontend structure (ADR-0014, segments `model/`, `api/`, `lib/`) is being laid out now, in stage 0. How a domain talks to the REST API is part of that structure: what `api/` imports, what is generated, what is hand-written. Deciding it in stage 1 would mean writing `telemetry.api.ts` by hand now and rewriting it then.

Generated code is third-party code. The app compiles with flags stricter than `strict` (`exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `noUnused…`); a generator's output is not written for them, and it must never be edited by hand to pass them.

## Options considered

1. **Generated files inside the domain** (`core/<domain>/generated/`, ADR-0015) — no build step; but the generated code is compiled with the app's flags, so it either fails them or needs exclusions in the app's `tsconfig`, lint and formatting configs.
2. **A workspace library** `frontend/projects/api-client`, one secondary entry point per OpenAPI document (`@scadalab/api-client/telemetry`), built by `ng build api-client` to `dist/` with its own plain strict `tsconfig`; the app sees only the built `.d.ts` through a `paths` mapping — generated code is isolated from the app's compiler flags, lint and formatting by construction. Costs a build step before `start`, `build`, `test` and `lint`.
3. **A versioned npm package** — rejected in ADR-0015 (item 7) and still rejected: one repository, one consumer.

Generator: `openapi-generator` (generator `typescript-angular`) against `ng-openapi-gen`, `@hey-api/openapi-ts`, `orval`. Chosen for its **maturity**. Cost: Java in the dev container (ADR-0011, deviation of 2026-12-14) and in CI for the drift check.

## Decision

Option 2 with `openapi-generator`, now in stage 0. The generated Angular client lives in the workspace library `frontend/projects/api-client`, one entry point per backend module document (`telemetry` first); `pnpm api:generate` regenerates it from `scada/openapi/`. The library is not a package: it has no version and is never published, the app reaches it through `tsconfig` `paths` to `dist/api-client/*`.

What stays from ADR-0015:

- Generated code is committed and never edited by hand; `api:generate` is run on purpose, not hidden in `prestart`/`prebuild`. (The library *build* runs before `start`/`build`/`test`/`lint`; generation does not.)
- Generated code is internal to its domain: only `core/<domain>/api/` imports `@scadalab/api-client/<domain>`; `index.ts` never re-exports it; the mapper turns DTOs into models.
- REST is not validated at run time; hub messages are (Zod, ADR-0015 deviation).

## Consequences

- `pnpm start`, `build`, `test` and `lint` first run `api-client:build`; a fresh clone needs no Java for them, only for `api:generate`.
- The library's `tsconfig.lib.json` is plain `strict`; the app's own code stays under all its flags against the built `.d.ts`.
- `frontend/projects/api-client/*/` is excluded from formatting (`.prettierignore`) and from lint; it is a generated folder in the "never hand-edit" rule of `CLAUDE.md`.
- CI drift check (ADR-0015) moves from stage 1 to week 4 of stage 0: build the backend, `pnpm api:generate`, `git diff --exit-code`. CI needs Java for that job.
- `eslint-plugin-boundaries`: an import of `@scadalab/api-client/*` outside `core/*/api/` fails lint.
- To verify at the generator step: the npm wrapper (`@openapitools/openapi-generator-cli`, license to check) and pinned generator version, options of `typescript-angular` for standalone/`provideHttpClient` and `inject()`, and how it handles OpenAPI 3.1.1 (`type: [..., "null"]`).
- Revisit if the generator's output fights Angular 22 (zoneless, signals) or 3.1 documents: the candidates of ADR-0015 remain, the library structure does not depend on the generator.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.

- 2026-12-14, **generator step, verified.** `@openapitools/openapi-generator-cli` 2.44.1 (Apache-2.0, dev dependency, exact version) runs generator jar **7.28.0**, pinned in `frontend/openapitools.json`, one entry per document. Its postinstall only prints an opencollective banner and is denied in `pnpm-workspace.yaml` (`allowBuilds`). Options: `fileNaming=kebab-case`, `supportsES6=true`; enums stay the default `const … as const` + type (no TS `enum`, compatible with `erasableSyntaxOnly`). OpenAPI 3.1.1: the generator warns "3.1 support is still in beta", nullable fields come out right (`value: number | null`). The README, `git_push.sh` and `.gitignore` of a standalone package are skipped with `openapiGeneratorIgnoreList`; `ignoreFileOverride` was passed to the jar but had no effect. Two runs give identical output. The generated services default to `basePath` `http://localhost`: the app must call `provideApi('')` so requests stay relative (dev proxy, nginx).
- 2026-12-14, **one client for all documents, checked and not taken.** The generator's own merge (`--input-spec-root-directory`, 7.28.0) produces one runtime with a service per tag, but drops `components`: schema names become operation-based (`GetTags200Response` instead of `TagSnapshotResponse`), enums are inlined per use (`GetTags200ResponseTagsInner.QualityEnum`), and the merged file is written into the input folder (`scada/openapi/`). Kept: one generated folder per document. If one client is wanted later, the candidate is a combined document emitted by ASP.NET Core next to the module documents (not verified yet).
- 2026-12-14, **build order by Nx (ADR-0020).** The `pnpm api-client:build &&` chains in front of `start/build/test/lint` are gone: the app project declares `implicitDependencies: ["api-client"]` (Nx cannot infer it, the path alias points to `dist/`, not to the library source) and `build`, `test`, `lint`, `serve` have `dependsOn: ["^build"]`. Checked: with `dist/api-client` deleted, `pnpm test` builds the library first, then runs the tests.
- 2026-12-14, **path.** The library moved from `frontend/projects/api-client` to `frontend/libs/api-client` (ADR-0020, step 2); everything else is unchanged.
- 2026-12-22, **OpenAPI stays 3.1 on .NET 11.** .NET 11 writes OpenAPI 3.2 by default; the SCADA host pins its build-time documents to 3.1 (`--openapi-version OpenApi3_1` in `OpenApiGenerateDocumentsOptions`), because this generator reads 3.1 in beta and 3.2 was not tested. The only diff of the move was `"openapi": "3.1.1"` → `"3.1.2"` (a patch of the same version, written by the newer Microsoft.OpenApi). The document tool also runs with `--environment Development`: it starts the host, and the base settings list no device (ADR-0034, step 2).
- 2026-12-23, **what the clients share is generated once.** A second client (`lab`, ADR-0035) would have repeated nine files, equal but for the title, with a `BASE_PATH` of its own to forget. The generator's settings are enough, no script and no templates of our own (`openapitools.json`): `globalProperty` chooses what a run writes, and `apiPackage: "<domain>"` puts the service one folder deep, so its `../configuration` is the shared file. The entry `shared` writes the shared files, each domain only its service and models, all into `generated/`. The `exports` of the library's `package.json` point at the generated files: `@scadalab/api/<domain>` is the service, `@scadalab/api/<domain>/model` its types; by hand there is only one `index.ts` with what the clients share. `provideApi('')` is called once, in `app.config.ts`. Checked: the built library has one `Configuration` and one `BASE_PATH`. A new domain is an entry in `openapitools.json` and two lines in that `package.json`. The library is now `frontend/libs/api`, imported as `@scadalab/api/…` (was `api-client`; the entries above keep the old name). If a document ever needs security schemes, look at `configuration.ts` again: it is generated from the `telemetry` document.
- 2026-12-23, **a client belongs to its domain** (developer's decision). The generated services come without `providedIn: 'root'` (`"providedIn": "none"`), and so do `TelemetryApi` and `LabApi`: a domain registers its own with `provideTelemetryApi()` in `app.config.ts` and `provideLabApi()` in the routes of the Lab screens. Who may import a client is the linter's rule, since DI does not see imports or types: `domain/<name>/api/` only `@scadalab/api/<name>`. `pnpm build` runs lint first, so a foreign import does not build; `pnpm start` does not lint. A check by the compiler itself would need a library per domain (rejected for now in ADR-0021). The price of no `root` is an error at run time when a registration is forgotten; `app.routes.spec.ts` opens every screen with the providers of the app and fails then.
- 2026-12-23, **route services are destroyed with the route.** By default the router keeps the injector of a route's `providers` after the user leaves. `withAutoCleanupInjectors()` (stable since Angular 22.2) in `app.config.ts` destroys it; `app.routes.spec.ts` checks this on `/lab/faults`.
