# 0028. Frontend data flow and state ownership

- Status: Accepted
- Date: 2026-12-16
- Amends ADR-0014, ADR-0026 and ADR-0027

## Context

Overview and Tags share live telemetry. A paginated history screen will instead read one page for the current URL. The shell can know the connection status before a telemetry snapshot arrives. Each value needs one owner.

## Options considered

- A store per feature would add a second layer even for screens that only display shared tags.
- Feature-owned HTTP adapters would duplicate contract handling across consumers.
- Domain modules expose stores and resource factories. A screen combines their data with its own view state.

## Decision

Use the third option. A feature imports a domain through its index.ts. Keep wire DTOs and transport ports private. The application root can register domain providers. No feature API or feature store. A component acts as the view model. Extract a component-scoped Angular service when coordinating several sources or child components becomes complex.

| Owner | Responsibility |
| --- | --- |
| Domain model | Plain TypeScript types and rules |
| Domain API | REST and live adapters, parsing and mapping |
| Domain state | SignalStore for event sequences and recovery. For parameterized reads expose a function creating an rxResource per consumer. |
| Router | Applied search, filters, sort order and page. The feature validates URL values and passes typed query signals to the domain. The backend searches, filters, sorts and paginates. |
| Component | Transient input and selection. Change a filter and reset its page in one navigation. |
| Core | Shared infrastructure. The channels module owns open channels and ConnectionStore. Navigation owns screen metadata and CurrentScreen. |

Read signals and pass inputs down. Send intents through outputs and owner methods. Derive values with computed. Never copy store data into another writable signal to keep it in sync. Keep model functions beside their types and reactive owners in state. Only core and domain state segments may build NgRx stores.

ScreenTitle stays in the shell because it owns the single screen heading and breadcrumb. ConnectionStatus translates channel state into header text. The generic StatusText only renders a level and text. ConnectionStore summarizes transport availability. Only the domain can establish whether its data is synchronized.

## Consequences

Current routes, providers and snapshot processing stay unchanged. Choose the URL helper when implementing a server-side query. Check ordinary import boundaries with lint, state behavior with unit tests and lazy loading with the production build. Review ownership and duplicate state manually.

## Channel naming

Earlier ADRs use `core/realtime`, `RealtimeChannels` and `ScadaLink`. Their current names are `core/channels`, `ChannelRegistry` and `ConnectionStore`. The header indicator is `ConnectionStatus`.

## Telemetry state

This supersedes the shared DataState wrapper in ADR-0014 and ADR-0026. TagStore keeps a private discriminated union based on TelemetrySync. During buffering it retains the last synchronized snapshot and any request error. Consumers read tags, sequence, hasData, isLoading, error and isLive. Connected describes the channel only. Screens show stale values until synchronization succeeds. The retry interval remains five seconds.

Shared HTTP error descriptions live in core/errors. Loading, ErrorMessage and EmptyState render text supplied by each screen. Query resources retain their own lifecycle.

## Deviations

- 2026-12-23 — `TagStore` of the frontend is renamed `TelemetryStore`: a store is named after its domain, like `LabStore` and `StationLayoutStore`. Older decisions keep the old name; `TagStore` is now only the class of the SCADA server.
