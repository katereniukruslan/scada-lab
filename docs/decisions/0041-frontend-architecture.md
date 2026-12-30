# 0041. Frontend architecture

- Status: Accepted
- Date: 2026-12-24
- Supersedes: ADR-0007, 0012, 0014, 0020, 0021, 0026, 0027, 0028

## Context

Nine decisions of one week corrected each other. This one states what holds. Two aims drive it: the quality of a value must survive the way to the screen, and boundaries are checked by a tool, as on the backend (ADR-0013). Where a file goes: `docs/frontend-architecture.md`.

## Decision

**One Angular application with folders by role.** Imports go one way: `feature` → `pattern` → `ui`; `feature`, `pattern`, `layout` → `domain` → `core`. Features do not import each other, nor do domains. A slice is imported only through its `index.ts`. Code moves up a level when a second consumer exists, not before.

**A domain is headless:** `model/` is plain TypeScript, `api/` is the only place that knows the server, `state/` owns what changes. Missing data is `null`; data from outside is narrowed, never cast.

**Data from the server say their state:** `loading`, `error`, `result` or `stale` (the last value, no longer live), one union `Loadable<T>` in `core/loadable`. Nobody guesses it from the data: `null`, an empty list or a flag beside them mean different things to different readers.

**Every value has one owner:**

| Value | Owner |
| --- | --- |
| Live data and recovery | An NgRx SignalStore in `domain/*/state/` |
| Shared data read once, without parameters: the plant structure | A SignalStore too: one copy, retried, read again after a reconnect |
| A read with parameters | A resource per consumer, from a function of the domain |
| Filters, sorting, page | The URL |
| Input and selection | The component, or a service scoped to it |
| The connection | `ConnectionStore` in `core/channels`; whether data is in sync, only the domain knows |

**A library wrapper must add meaning:** quality, a gap in a chart, the transport. SignalR is imported only in `core/channels/signalr/`. UI libraries: ADR-0033.

**An Nx library only for code with a boundary of its own:** the generated client and the diagram engine. Nx is for the frontend only. The package manager is pnpm.

**`pnpm lint` enforces this.** A new rule is proved with a forbidden import that must fail. The bundle budget detects unexpected growth: find what grew, then fix it or raise the limit with the reason.

## Rejected

- **Every layer an Nx library:** tried; six projects for a few hundred lines and no reuse.
- **The domain model in a library of its own:** tried; one domain in two places was hard to follow.
- **The Angular CLI without Nx:** simpler and enough; Nx was taken because experience with it is a goal of this project.
- **Stores as plain classes:** each repeated loading, failure and clean-up. **NgRx Store:** too much ceremony. **TanStack Query:** made for request and response, not for a live stream.

## Consequences

- Some duplication until a second consumer appears; an Angular major version waits for Nx.
- Lint sees imports, not ownership: that is checked in review.
