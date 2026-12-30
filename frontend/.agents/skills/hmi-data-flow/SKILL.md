---
name: hmi-data-flow
description: Screen routes, domain boundaries, data flow and API changes.
---

# hmi-data-flow

- Layers: `core/`, `domain/`, `layout/`, `ui/`, `pattern/`, `feature/`. Independent domains expose `index.ts`. Keep pure types and behavior in `domain/<name>/model/`, stores and sync in `state/`, adapters in `api/` (ADR-0041). Features never import each other.
- ADR-0041: NgRx only in `core/*/state/` and `domain/*/state/`. Features consume domain stores or resources via index.ts. Use local signals or a component service for orchestration. Only domain API adapters access server contracts. Keep SignalR under core/channels/signalr. Presentation layers import the approved Angular Aria entry points directly from `@angular/aria/*`, without a re-export from ui/ (ADR-0033).
- For screens read “Screens and channels” in docs/frontend-architecture.md. Register metadata via describeScreen and route.texts.ts. Lazy-load features via their public entry points from app.routes.ts.
- For server search and pagination derive query parameters in the feature and pass them to the domain query. Keep Router out of domain code and use rxResource for parameterized reads.
- Regenerate libs/api/generated/ from the contract with pnpm api:generate. Inspect the diff and run lint and tests.
- Data from the server are a `Loadable<T>` (core/loadable, ADR-0041): `loading`, `error`, `result`, `stale`. Stores and resources expose it. Give it whole to `*hmiLoaded`; elsewhere `Loadable.map`, `Loadable.lastKnownOr` or a switch over `state` (table in docs/frontend-architecture.md). The old value of `stale` is `last`, not `value`: show that it is old. Never infer the state from `null`, an empty list or a flag beside the data (`hasData`, `isLoading`: lint refuses them). `null` is only for a fact inside a result.
- A `TagValue` has `value` only when it is `Good`, otherwise `last`. Decide on `value`, show `TagValue.lastKnown(tag)` with the quality beside it, make one only with `TagValue.of()`, in tests too.
