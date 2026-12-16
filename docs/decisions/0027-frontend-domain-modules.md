# 0027. Frontend domain modules

- Status: Accepted
- Amends ADR-0014, ADR-0021 and ADR-0026

## Context

Infrastructure and telemetry shared core. Splitting pure rules into an Nx library previously scattered the files for one domain.

## Decision

Keep infrastructure in core. Group each domain under `apps/hmi/src/app/domain/<name>/` behind its own index.ts. Keep plain TypeScript types and behavior in model, transport ports and adapters in api, and stores and synchronization in state. State can use api and model. API can use model. Model imports only local files. Tests may also import Vitest.

## Consequences

ESLint checks imports and common browser globals. Keep tests beside the code. Loading, provider registration and data flow stay unchanged. Verify with lint, tests and a production build. A model importing Angular must fail lint.


## Amendment 2026-12-16

[ADR-0028](0028-frontend-data-flow.md) supersedes earlier placement rules. NgRx belongs in core or domain state segments. Features consume public domain APIs and keep view state in the URL or component. ConnectionStore belongs to core/channels.
