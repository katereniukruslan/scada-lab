# 0019. Angular API client: openapi-generator, built as a workspace library

- Status: Accepted
- Date: 2026-12-14, last changed 2026-12-23

## Context

The app compiles with flags stricter than `strict`. Generated code is not written for them and must not be edited to pass them.

## Decision

`openapi-generator` (`typescript-angular`, version pinned in `frontend/openapitools.json`), chosen for its maturity, writes into the workspace library `frontend/libs/api`. The library is built with its own `tsconfig`, so the app sees only `.d.ts` files. Nx builds it before `start`, `build`, `test` and `lint`.

- **One entry per document:** `@scadalab/api/<domain>` is the service, `…/model` its types. What clients share is generated once; `provideApi('')` in `app.config.ts` keeps requests relative.
- **A client belongs to its domain:** services come without `providedIn: 'root'`, a domain registers its own, and lint lets only `domain/<name>/api/` import it. A forgotten registration is a run-time error; `app.routes.spec.ts` opens every screen to catch it.
- **OpenAPI stays at 3.1:** .NET 11 writes 3.2 by default, the generator reads 3.1 in beta, and 3.2 was not tested.
- Lab 2.0.0 uses `oneOf` with a required discriminator on each variant. The [Lab transformer](../../lab/ScadaLab.Lab/Program.cs) narrows .NET's default `anyOf` because generator 7.28.0 flattened it into one interface with settings even for unreachable turbines.
- A new domain is an entry in `openapitools.json` and two lines in the library's `package.json`.

## Rejected

| Option | Why |
| --- | --- |
| Generated files inside the domain | Compiled with the app's flags; needs exceptions in three configs |
| `ng-openapi-gen`, `@hey-api/openapi-ts`, `orval` | Younger; they remain the way out, the library does not depend on the generator |
| One merged document for all modules | The generator's merge drops schema names (`GetTags200Response` instead of `TagSnapshotResponse`) |

## Consequences

- Java is needed for `api:generate` and the CI drift check, for nothing else.
- When a document needs security schemes, look at `configuration.ts` again: it is generated from the `telemetry` document.
