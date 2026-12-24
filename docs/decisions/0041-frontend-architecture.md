# 0041. Frontend architecture

- Status: Accepted
- Date: 2026-12-24
- Supersedes: ADR-0007, 0012, 0014, 0020, 0021, 0026, 0027, 0028. ADR-0022 was already superseded by ADR-0033

## Context

Nine decisions made between 2026-12-12 and 2026-12-16 corrected each other: to learn where a file goes one had to read them all in order. This one states what holds today; nothing in the code changes with it. How it is applied, with examples: `docs/frontend-architecture.md`.

What drives the design:

- the client grows from one table to dashboards, diagrams, alarms and protocol inspectors, written by one developer;
- the quality of a value must survive the way to the screen (ADR-0002);
- the backend has boundaries that the compiler checks (ADR-0013); the frontend follows the same idea with a linter.

## Decision

### Layers

One Angular application, `apps/hmi`, with folders by role:

| Layer | Holds | May import |
| --- | --- | --- |
| `feature/` | Lazy screens reached by a route | `pattern`, `ui`, `domain`, `core` |
| `pattern/` | Shared presentation of application data | `ui`, `domain`, `core` |
| `layout/` | Frames around the screens | `ui`, `domain`, `core` |
| `ui/` | Components with inputs and outputs only, no domain types | `ui` |
| `domain/<name>/` | Headless: `model/`, `api/`, `state/` of one domain | `core` |
| `core/` | Shared infrastructure: channels, errors, navigation, theme | `core` |

- Features never import each other, and neither do domains: they are combined in `feature/` and `pattern/`.
- A slice is imported only through its `index.ts`.
- Code moves up one level when a second consumer exists, not before. Isolation beats DRY.

### Domain

- `model/` is plain TypeScript: no Angular, RxJS or transport. `api/` is the only place that knows the server: the generated client, Zod, the mapping from wire to model. `state/` owns what changes.
- Missing data is `null`, never `0` or an empty string. Data from outside arrives as `unknown` and is narrowed; type assertions (`as T`) are not used.

### State: one owner per value

| Value | Owner |
| --- | --- |
| Live data and recovery | An NgRx SignalStore in `domain/*/state/` |
| Reads with parameters | A resource per consumer, created by a function of the domain |
| Filters, sorting, page | The URL |
| Input and selection | The component, or a service scoped to it when it grows |
| State of the connection | `ConnectionStore` in `core/channels`: it knows the transport only; whether data is in sync, only the domain knows |

Stores are built only in the `state/` folders of `core/` and `domain/`. Nothing copies store data into another writable signal; derived values are `computed`.

### Libraries

- **A wrapper must add meaning** the library does not have: a value with quality, a chart with a gap for `Bad`, the transport. No 1:1 wrappers of buttons and inputs: they would repeat every input, focus and keyboard rule of the original.
- SignalR is imported only in `core/channels/signalr/`, behind `ChannelRegistry`. The look and the approved UI libraries: ADR-0033.
- **An Nx library only for code with a boundary of its own:** the generated client (`libs/api`, ADR-0019) and the diagram engine (`libs/mimic`, ADR-0036). Layers stay folders.
- Nx is for the frontend only; the backend and the repository use native tools. The package manager is pnpm: strict `node_modules`, and install scripts run only when allowed.

### Enforcement

`pnpm lint` checks the layers, the entry points and who may import which library (`no-restricted-imports`, and Nx tags between projects); madge checks import cycles. A new rule is proved with a forbidden import that must fail.

The bundle budget is a detector of unexpected growth, not a load-time target. When it warns, find what grew, then fix it or raise the limit with the reason.

## Options rejected

| Option | Why not |
| --- | --- |
| Technical folders (`components/`, `services/`) | Say nothing about who may import whom |
| Feature-Sliced Design in full | Its own vocabulary, a weaker fit with Angular DI and lazy routes. Its segments are used inside a slice |
| Every layer an Nx library | Tried on 2026-12-14: six projects for a few hundred lines, generators changing shared files, no reuse |
| A separate Nx library for the domain model | Tried and moved back on 2026-12-15: one domain in two places was hard to follow |
| No Nx, only the Angular CLI | Simpler, and enough for the boundaries. Nx was taken because working experience with it is a goal of this project |
| Stores as plain classes | Every store repeated loading, failure and clean-up by hand |
| NgRx Store with actions and effects | Too much ceremony for a few stores |
| TanStack Query | Made for request and response; the main data here is a live stream (ADR-0006) |

## Consequences

- Where new code goes is answered by a few questions: a route? its own data? inputs only? no UI?
- A feature can be rewritten or deleted without touching another.
- The price: some duplication until a second consumer appears, `nx migrate` at upgrades, and an Angular major version that waits for Nx.
- ESLint sees paths and import names: that a value has one owner is checked in review.
- Reconsider the split by context (domain and data access as libraries) when a second domain needs types of the first (`docs/open-questions.md`).

## Deviations

None yet.
