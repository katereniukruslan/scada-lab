# 0026. State in core: NgRx SignalStore

- Status: Accepted
- Date: 2026-12-15

## Context

ADR-0014 chose "no state library": every store in `core/<domain>/` is a class with `signal`, `computed` and hand-made subscriptions. With one store (`TagStore`) that was enough. Two things changed:

- **Loading and failure repeat in every store.** `core/data-state` gives one `DataState<T>` and the rule of live stores (`liveDataState`), but each store still wires the signals, the failure and the retry by hand. Alarms, events and trends (stages 1–4) would copy that wiring.
- **The hand-made parts are the fragile parts.** `TagStore` keeps `snapshotRequest`, `retryTimer` and their clean-up in `DestroyRef` itself; "a newer request cancels an older one" is written by hand instead of being `switchMap`.

The project is also a portfolio piece: NgRx is the state library most Angular job descriptions name, and SignalStore is its signal-based API.

## Options considered

1. **Own classes (as now)** — no dependency, full control; every store repeats loading, failure and clean-up, and there is no shared way to add them.
2. **NgRx SignalStore (`@ngrx/signals`)** — a store is composed from features (`withState`, `withComputed`, `withMethods`, `withHooks`), and our own features (`signalStoreFeature`) add loading and failure to any store in one line; `rxMethod` turns a stream with `switchMap` into a method, with clean-up tied to the store. One package, MIT, peers `@angular/core ^22` and `rxjs ^7.4`. Cost: a dependency and its API to learn.
3. **NgRx Store (Redux: actions, reducers, effects)** — proven, with devtools; far more ceremony than a few stores need, and observables first where we use signals.
4. **A server-cache library (TanStack Query)** — strong for request–response data; our main data is a live stream (snapshot + deltas, ADR-0006), which it does not model, and it would sit beside a store anyway.

## Decision

Option 2. **Every store in `core/` is an NgRx SignalStore**, `@ngrx/signals` 22.0.1, pinned exactly like the other runtime libraries. Loading and failure become our own store feature `withDataState()` in `core/data-state`. `@angular-architects/ngrx-toolkit` (devtools, `withCallState`) is not added: it also needs `@ngrx/store`; devtools are a separate decision if we miss them.

What is a store and what is not:

- Stores: `TagStore` (`core/telemetry`), `ScadaLink` (`core/scada-link`); later the stores of alarms, events, trends; a feature's own state (filter, sort) as a `signalStore()` in the route's `providers`.
- Not stores, stay classes: `CurrentScreen` (a `TitleStrategy`, a contract of the router), `TelemetryApi`, `RealtimeChannels` and `SignalRChannels` (transport, no screen state), test fakes.

## Consequences

- `@ngrx/*` is allowed only in `core/`: the other layers read a store's signals and call its methods, they never build one. `no-restricted-imports` in `frontend/eslint.config.mjs` (`notStateLibrary`) checks it for the app root, `ui/`, `layout/`, `pattern/`, `feature/` and `core/realtime/`; `lib/` segments may not import it either. The pure sync (`core/telemetry/lib/telemetry-sync.ts`) does not change.
- A store's public API stays signals and methods, so screens and their tests do not change when a store is rewritten; `tag-store.spec.ts` unchanged is the check that the rewrite kept the behaviour.
- Migration in small steps: `ScadaLink` first (only `withComputed`), then the loading feature and `TagStore`.
- To verify: `pnpm lint` (a probe file importing `@ngrx/signals` in `feature/` fails with this ADR's message), `pnpm test`, `pnpm build` (`Initial total` within the budget), scenario S-07 after `TagStore` moves.

## Deviations

Add when the implementation departs from the decision; leave the sections above as written, so the reasoning stays visible.


## Amendment 2026-12-16

[ADR-0028](0028-frontend-data-flow.md) supersedes earlier placement rules. NgRx belongs in core or domain state segments. Features consume public domain APIs and keep view state in the URL or component. ConnectionStore belongs to core/channels.
