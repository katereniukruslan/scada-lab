# Frontend architecture

Where code goes, how data live and how states are shown. Beside it: [forms](frontend-forms.md), [code style](frontend-code-style.md), [data flow by domain](frontend-data-flow.md). The reasons are in ADR-0041 (structure, state, libraries), ADR-0033 (the look), ADR-0036 (diagrams), ADR-0037 (stable layout) and ADR-0016 (accessibility).

## Where code goes

```
apps/hmi/src/app/
  core/       infrastructure: browser, channels, errors, loadable, navigation, resource, retry, theme, time
  domain/     headless domains: access, telemetry, alarms, history, plant-structure, lab
  layout/     frames around the screens: the shell and its parts
  ui/         components with inputs and outputs only; ui/symbols/ for diagrams
  pattern/    shared presentation of application data
  feature/    lazy screens: overview, alarms, trends, tags, fault-injection
  tmp/        throwaway screens (the Gallery); nothing imports it
apps/hmi/src/styles/   the kit: tokens and one CSS file per widget
libs/api/              generated REST client, one entry per document
libs/mimic/            the diagram engine
```

| Question | Place |
| --- | --- |
| Can you navigate to it by URL? | `feature/` |
| Used by several screens and takes its data from a domain? | `pattern/` |
| Used by several screens, data only through inputs? | `ui/` |
| No UI: data, logic, the server? | `domain/<name>/` |
| A frame, or a part only the frame uses? | `layout/` |
| Needed by one screen? | Inside that feature |

**By fact, not in advance.** Code moves up when a second user appears and back when one is left. Within a large feature the same rule holds between its sub-features: what two of them need moves one level up, to their parent. Exceptions that live in `ui/` from the start:

| Drawn element | Place |
| --- | --- |
| Indicator: shows a number, its own `<svg>` in HTML | `ui/<name>-indicator/` |
| Symbol: equipment on a diagram, a `<g>` placed by `libs/mimic` | `ui/symbols/<name>.symbol.ts`, with its ports; one file with template and its own styles, the shared ones are in `symbol.style.css` |

A breaker on a diagram is a symbol, not a control: a click only selects it. `ui/symbols/` has its own `index.ts`, which keeps the symbols out of the startup bundle.

## Imports

```text
feature → pattern, ui, domain, core
pattern → ui, domain, core
layout  → ui, domain, core
domain  → core
```

- Every slice of `core`, `domain`, `pattern` and `feature` has an `index.ts`, and others import only that. `ui/` has one for the whole layer. No `index.ts` in the folder of a component: it hides nothing and invites cycles.
- Features do not import each other, nor do domains.
- `ui/` knows no domain types. The table from `DataQuality` to what a component shows, `VALUE_STATES`, is in `pattern/telemetry`, and so are the operator's words for a quality reason.
- A service lives as long as the route that needs it. In the root (`app.config.ts`, `providedIn: 'root'`) is only what the application needs before anybody is logged in: the session, the browser, how it looks (`app.display.ts`). Connections and stores of the plant belong to the route of the shell (`app.routes.ts`), what one feature needs to its routes. The router destroys them when the route is left.
- A layout is a route: `/login`, or the shell with the screens as its children. Each loads when it is opened. Where the session leads, guards included, is in `app.session.ts`; who is logged in, in `SessionStore`.

`pnpm lint` checks this, and `pnpm build` runs lint first; `pnpm start` does not.

## Inside a slice

| Segment | What is in it |
| --- | --- |
| `model/` | Types and pure functions; in a domain plain TypeScript only |
| `state/` | What changes: stores (`.store.ts`, the only place for NgRx), resources (`.resource.ts`), synchronisation. Which of them: ADR-0041 |
| `api/` | The server: generated client, Zod schemas, wire → model; the live stream |
| `testing/` | Fakes for tests |
| the root | `index.ts`, routes, providers, a folder per component |

A segment exists when it has a file. In `pattern/`, `feature/`, `layout/` and `ui/` helpers stay beside the component that uses them.

**Data for one screen are prepared in its component** with `computed`; a longer calculation is a pure function beside it (`overviewFeeders`). Only a component with many signals and actions gives them to a class of its own, `<name>-view.ts` in the `providers` of the component (`TrendsView`): the component then only draws. Not for every screen: a class that only passes data on is one more file to read.

**A screen connects, its parts show.** The screen reads the address and the stores, and gives a part its values as `input`; the part says what the user did as `output` (`TrendsScreen` and `TrendFilter`). A part becomes a component of its own when both are true:

1. It has a name of its own (filter, table, menu) and logic or injected services that the rest of the component does not use.
2. The parent loses more than it gets back as bindings. A few links with two inputs stay where they are (the pages of `AlarmLog`).

The number of lines is a reason to look, not a reason to split. A part that takes the same store wherever it stands may inject it (`LoginForm`, `ScreenFrame`).

## Composing the UI

Take the first that is enough:

| Needed | Use |
| --- | --- |
| Only a look | A class or an attribute, and CSS (`hmi-button`, `data-size`) |
| Behaviour on one element | A directive on the plain HTML element (`hmiBusy`) |
| The same behaviour in several directives | `hostDirectives` (`FieldValidity` in `TextInput`) |
| Markup of its own | A component; what differs inside it comes through `ng-content` (`ScreenFrame`) |

The element stays a plain `<button>` or `<input>`, so its attributes and events need no inputs of ours. A third input that only shows, hides or selects a variant says that a component should be taken apart. A setting that a parent gives its children through a token is the last choice: it is hard to find.

## Live data

All domains, with diagrams: [frontend-data-flow.md](frontend-data-flow.md). A value on screen: server → `domain/telemetry/api` → `TelemetryStore` → screen → `TagValueDisplay` → `ValueDisplay`.

- `core/channels` gives every domain the same shape, whatever the transport: `LiveFeed<T>` with `state` (`ChannelState`), `connected` (each connection: start over) and `messages`. The domain hides its feed behind a token (`TELEMETRY_STREAM`), so a test or a replay replaces it.
- `state/telemetry-sync.ts` is snapshot + sequence + deltas as pure functions (ADR-0006).
- REST answers are typed by the generated client. Hub messages arrive as `unknown`, and a Zod schema checks every field.
- **A bad value cannot be read as a good one.** `TagValue` is a union by `quality`: only `Good` has `value`, the others have `last`, so `tag.value` without a look at the quality does not compile. For a decision take `value` of a `Good` tag; to show the number with its quality, `TagValue.lastKnown(tag)`. Make one with `TagValue.of()`, in tests too: it refuses what breaks ADR-0002, as the constructor of the server does.
- The connection says only that the channel is open. Whether values are live, only the store knows (`state` of its data).
- `domain/alarms` needs no deltas: the hub sends the whole list, the greater `sequence` wins, and a new connection starts over.
- A read with parameters is a resource created by a function of the domain; `refreshedResource` in `core/resource` asks again after a time (`everyMs`), on an event (`refreshOn`) or both, and less often while it fails (ADR-0025). It knows requests only; the domain says which event matters: `logWritten` of its stream, or `CONNECTION_RESTORED` from `core/channels`, silent where there is no connection. Filters, sorting and page come from the URL.

**Requests and the connection do not know each other.** `core/resource` reads by request, `core/channels` keeps SignalR open, and both take their times from `core/retry`. Lint holds it. What it cannot see:

- **A shared function takes from outside what only some callers need,** as an option (`refreshOn`), and does not inject it inside: a hidden dependency works for everybody and is seen by nobody.
- **An event of another slice is a token with `NEVER` as the default** (`CONNECTION_RESTORED`, `RECONNECT_ON`). Its owner gives the value in its provider, the domain passes it on.
- **One option does not switch another off.** Each says one thing: `everyMs` the time, `refreshOn` the event.
- **A file lies where its meaning is, not where its imports are.** Ask in which folder somebody would look for it by its name.

## Errors and loading

A **state** is shown where it lives, as long as it lasts. Only an **event** may be a toast: a toast that faded is a missed "no data".

| What happened | Where it is shown |
| --- | --- |
| The browser lost the SCADA | The header, always; after 30 s with a banner in it (ADR-0025) |
| A screen is being opened, or its first data are on their way | A thin bar at the top of the page (`layout/loading-bar`), after 0.2 s; not for a refresh. `*hmiLoaded` reports to it by itself |
| Data not loaded, failed, not live, or a source is silent | The status line of the screen; the last values stay |
| Bad quality of a value | At the value |
| Result of an operator action | In its dialog and the event log |
| A programming error | The global `ErrorHandler` |
| A process alarm | The Alarms screen, and its count by priority in the header (ADR-0043) |
| A refused login or logout | The dialog of the user in the header, or the login page |
| Nobody with `plant.read` is logged in | `/login?returnUrl=…`; when a session ends while a screen is open, `SessionWatcher` (`app.session.ts`) goes there; the services of the plant are destroyed with their route, so no value stays in memory |
| The connection is gone while a screen is open | The screen stays, its data are marked as not live: never the login page |
| A refused acknowledgement | The status line of the Alarms screen, until the next one |

Every store and resource gives `Loadable<T>` (`core/loadable`), and that is the only form in which a component gets them:

| `state` | Meaning | On screen |
| --- | --- | --- |
| `loading` | Nothing came yet | The structure with "…" in place of values |
| `error` | Nothing came, and why | The reason in the status line, "No data" in place of values |
| `result` | The server said this, also when it is an empty list | The values, or "there are none" |
| `stale` | The last value, in `last`, not the present one; `error` says why when it is known | The last values, dimmed |

How to read it, from the usual way to the rare one:

| Need | Use |
| --- | --- |
| Draw a block | `*hmiLoaded` with the whole `Loadable`: it marks old data by itself |
| Change the value, keep the state | `Loadable.map` |
| A value outside a block, or a decision | `Loadable.lastKnownOr(data, fallback)`; show beside it that it may be old |
| Another text for every state | A table by `state` |
| Another behaviour for every state | `switch` |

An old value has another name, `last`, so code that forgets about `stale` does not compile, in templates too. That it is also shown as old, only a review sees.

Do not infer the state from `null`, from an empty list or from a flag such as `hasData` or `isLoading`: lint refuses those names. `null` stays for a fact inside a result: a tag without a value, an alarm that is not over. In a template the switch is written once, in `*hmiLoaded` (`pattern/loadable`): `<ul *hmiLoaded="alarms(); empty: texts.none; let list">` draws the element only with a value, marks it when it is stale and puts "…", "No data" or the text for an empty list in its place. On a `<tbody>` the head of the table stays and the text is a row as wide as the table. Its input is a list, so a page is mapped first (`Loadable.map`). `loadableNotice` beside it makes the notice for the line of the screen; `staleUnlessConnected` in `core/channels` turns a result into `stale` when the connection is gone.

### What the operator is told, and where

| Question | Where | What says it |
| --- | --- | --- |
| Is there a connection? | The header | `ConnectionStatus`; after 30 s `ConnectionBanner` too (ADR-0025) |
| Why are data missing or old? | The line at the bottom of the screen | `[notice]` of `<hmi-screen-frame>` (`pattern/screen-frame`) |
| What stands in place of missing data? | Their own place | `*hmiLoaded`, with `Placeholder` inside |
| Can this number be trusted? | Beside the number | `<hmi-tag-value-display>` |

A new text goes to one of these places, or beside the control it answers, as in the login form. A `Notice` is a level and a text, drawn by `<hmi-notice-text>` everywhere; with `announce` a screen reader hears it.

The notice of a screen is `computed(() => telemetryNotice(this.store.data()))`. Several are joined with `??`, the most important first: the first that applies is shown. The frame shows none while the header says that the connection is gone, so a screen does not inject `ConnectionStore` for that. The notices are pure functions of the data they get. The part with live values is marked as stale by `*hmiLoaded`, or by `[class.hmi-stale]` where that does not fit; controls are not.

## Screens and channels

- A screen is a route, so it can be linked, and Back works. Tabs are child routes. Whether a faceplate is a route or an overlay is open.
- State goes into the URL when a colleague opening the link would need it; hover, the zoom of a diagram and an expanded row stay in the component. The period of a trend is in the URL.
- A channel and its state live differently: alarms are always open, frames of an inspector only while its screen is.

## Diagrams

- A diagram is data: a scheme of nodes and links, symbols by kind, and a pure function from tags to statuses beside it (`feature/fault-injection/farm-diagram`).
- A switch position is two bits: open, closed, intermediate, faulty, plus quality. Position is shown by shape as well as colour, because colour conventions differ between countries.
- Control (stage 2): a click selects → "Select" → confirmation → "Execute" → wait for the position from telemetry. The server checks interlocks; the screen says why a command is refused.
