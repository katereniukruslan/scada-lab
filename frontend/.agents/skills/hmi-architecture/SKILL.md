---
name: hmi-architecture
description: Where a file goes, what may import what, public index.ts, tokens between slices, lifetime of services and startup bundle. Use before adding, moving or splitting a file, folder, provider or shared function.
---

# HMI architecture

Read [frontend-architecture.md](../../../../docs/frontend-architecture.md) first: the map of folders, which folder answers which question, the direction of imports and the segments of a slice. The reasons: ADR-0041. Lint holds the imports; here is what it cannot see.

## Where

- **A file lies where its meaning is,** not where its imports are: in which folder would somebody look for it by its name?
- **No `model/`, `utils/` or `helpers/`** in `pattern/`, `feature/`, `layout/`, `ui/`: a helper stands beside its component.
- **`state/` is what we know about the plant, not what a screen shows.** Would it mean anything without a screen? An alarm does: `domain/<name>/state/`. The selected turbine does not: the component or the URL. That a request is on its way, or was refused, is a fact too.
- **`api/` is only the server:** the requests of this domain and what the answers mean, errors too (`describeSessionError` turns 409 into "There are no users yet"). What concerns the requests of every domain is in `core/requests` (`unauthorizedInterceptor`); what keeps the state equal between pages is in `state/` (`SESSION_BROADCAST`).
- **A folder of `core/` is a topic, not one function.** A new function goes to the topic it belongs to (`busyKeys` and `refreshedResource` are both about requests); a new topic needs at least two files.
- **A new slice** of `core`, `domain`, `pattern` or `feature` gets an `index.ts`, and others import only that. A folder of a component gets none.

## Between slices

- **A shared function takes what only some callers need as an option.** Before an `inject` in it, ask whether every caller needs it.
- **An event of another slice is a token with `NEVER` as the default** (`CONNECTION_RESTORED`). Its owner gives the value in its provider.
- **DI: a class is its own token.** An `InjectionToken` is for what a class cannot be: a value, a function, a stream, or a contract with several implementations.
- **Two domains meet in a screen,** not in each other.
- **`app.guards.ts` says whether a person may open a page and where to go if not.** Who the person is and what they may do is in `domain/access`; "leave without saving?" belongs to its screen.
- **What a library may replace** keeps its contract apart from the drawing (`ui/trend-chart/trend-span.ts`).
- **A wrapper around a library must add meaning:** quality, a gap in a chart, the transport.

## How long it lives

| Needed                                              | Provided in                             |
| --------------------------------------------------- | --------------------------------------- |
| Before anybody is logged in: session, browser, look | The root                                |
| By the screens of the plant: connections, stores    | The route of the shell, `app.routes.ts` |
| By one feature                                      | Its routes                              |
| By one component                                    | Its `providers`                         |

The router destroys them with the route, so after a logout no value of the plant is left.

## Startup bundle

What `app.component.ts`, `app.config.ts` and `app.routes.ts` import statically is loaded at once. A layout loads with `loadComponent`, a feature with `loadChildren`. After changing what a route loads, a dependency or an `index.ts`, run `pnpm check:agents --build` and compare the initial and lazy chunks.

## Rejected

| Approach                                                   | Why                                                         |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| Preparing a shared component before the second user        | It is shaped by a guess                                     |
| A shared function that listens to the connection by itself | The Lab has none; a hidden dependency (`refreshedResource`) |
| A service or a token for a list of constants               | Import it                                                   |
| An Nx library per layer                                    | Tried: ADR-0041                                             |
