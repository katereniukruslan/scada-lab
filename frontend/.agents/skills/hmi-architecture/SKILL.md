---
name: hmi-architecture
description: Where a file goes, what may import what, public index.ts, tokens between slices, lifetime of services and startup bundle. Use before adding, moving or splitting a file, folder, provider or shared function.
---

# HMI architecture

Use the [placement guide](../../../../docs/frontend/architecture.md#where-code-goes) and ADR-0041. Decide what would make the code change.

## Where

- A domain owns facts that matter without a screen. Place pure rules in `model/`, mutable facts and synchronisation in `state/`. Selection belongs to the URL or component.
- Keep transport, server errors and mapping in `api/` (`describeSessionError`). Shared request handling belongs in `core/requests`. Tab synchronisation belongs in state (`SESSION_BROADCAST`).
- Put a screen-only helper beside its consumer. Avoid `model/`, `utils/` and `helpers/` in presentation layers. A new core topic needs at least two files.
- Expose slices of `core`, `domain`, `pattern` and `feature` through `index.ts`. Component folders need none.

## Decisions and effects

For [independent rules](../../../../docs/frontend/architecture.md#functional-core-imperative-shell), pass values and time into a pure function. `TelemetrySync` decides, the store performs I/O. Keep simple assignments inline. Use named methods for user actions.

## Between slices

- Join domains in a screen. `app.guards.ts` decides access and redirects, `domain/access` supplies permissions. Unsaved changes belong to the screen.
- Make dependencies needed by only some callers optional. Publish cross-slice events through a token defaulting to `NEVER`. Its owner supplies the stream (`CONNECTION_RESTORED`).
- Inject classes directly. Use tokens for values, functions, streams and alternative implementations.
- Keep replaceable drawing contracts separate (`ui/trend-chart/trend-span.ts`). Wrappers must add meaning such as quality or chart gaps.

## How long it lives

Use the [provider table and logout test](../../../../docs/frontend/architecture.md#provider-lifetime). Scope feature-only providers to feature routes and screen-only providers to the component.

## Startup bundle

Static imports in `app.component.ts`, `app.config.ts` and `app.routes.ts` load immediately. Check bundle boundaries after changing exports.

## Rejected

| Approach | Why |
| --- | --- |
| Share before a second use | The next consumer may need different behaviour |
| Implicit connection in shared reads | Lab has no channel |
| DI for constants | A direct import suffices |
| Nx library per layer | ADR-0041 records the overhead |
