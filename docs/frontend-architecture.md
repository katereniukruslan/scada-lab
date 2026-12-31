# Frontend architecture

Where code goes and how it is written. The reasons are in ADR-0041 (structure, state, libraries), ADR-0033 (the look), ADR-0036 (diagrams), ADR-0037 (stable layout) and ADR-0016 (accessibility).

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

## Forms

Signal Forms (`@angular/forms/signals`), also for a small form, so that there is one way: the model is a signal, `[formRoot]` submits. The rules and their texts are a Zod schema (`zod/mini`) in `<name>-form.schema.ts` beside the form, joined with `validateStandardSchema`. It only checks: a `z.trim()` does not change the value of the form. It also does not tell the field that it is required, so the input gets `aria-required="true"`. A field is a `<label class="hmi-field">` around a native input with a directive from `ui/field/`: `hmiTextInput`, `hmiPasswordInput`. The directive brings `FormField` and the shared behaviour (`FieldValidity`: `aria-invalid`) through `hostDirectives`, so do not import `FormField` itself: then a bare `<input [formField]>` does not compile. A new kind of input is composed the same way. Not `FormsModule` or `ReactiveFormsModule`; lint holds both. What the server refuses stays in the domain store. A single control that applies at once, such as a filter, needs no form.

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

## Code style

Lint and Prettier check most of the style. What they do not say:

- **File names:** `<name>.<role>.ts` when the role helps (`.component`, `.store`, `.api`, `.schema`, `.mapper`, `.provider`, `.token`, `.config`, `.texts`, `.routes`); never `.service`, `.model`, `.utils`, `.helpers`. A component has `.component.ts`, `.template.html`, `.style.css` and its tests in one folder.
- **One thing, one word; one word, one thing.** `Display` is a component that shows a value, `Notice` a level and a text for the operator, `Message` data for a program, `link` leads to another screen, `connection` is with the server, `url` is where a page is, `address` a register in a device, `Format` turns a value into text. Old data are `stale`, their value is `last` or `lastKnown…`. The name of a function says what comes out (`Loadable.toStale`), not when it is called.
- **Functions about one type are in an object with its name:** `Loadable.map`, `TagValue.of`. Functions about one thing whose names are unclear alone are in an object too: `trendPeriod.fit`. A name clear by itself stays a function: `screenLink`.
- **UI text** is in a `*.texts.ts` beside its consumer; a text with parameters is a function that gives the whole sentence. Route titles are in `route.texts.ts`.
- **A type parameter says what it stands for:** `TData`, `TParams`, not `T` and `P`; lint checks it.
- **No `as`,** parsers included: a parser narrows, it does not trust. `as const` is fine.
- **A `switch` over a union names every member, without `default`,** so a new member from the server fails lint where it is not handled.
- **The present moment is `NOW`** (`core/time`), or a parameter in `model/`; lint refuses `new Date()` and `Date.now()`. It is the clock of the workstation; a length of time is measured with `performance.now()`.
- **Missing data is `null` and an explicit "no data",** never `?? 0`.
- **A button whose result comes later** stays disabled until the whole chain ends, so a double click never sends two commands.
- **Component tests go through a harness** (`*.harness.ts`) with methods in the language of the screen (`getValue()`, `isUnreliable()`); inside it elements are found by `data-testid`, in lower case. Pure functions, stores and parsers are tested directly.
- **An Angular runtime report (`NG0…`) fails the test** (`test-setup.ts`).
- **Comments are rare:** only where the code alone would be misread, such as a workaround, an order that matters or a rule of the domain. The rest is said by a name, a type, a test or a document. No `eslint-disable`: if a rule is in the way, we discuss the rule.

## Screens and channels

- A screen is a route, so it can be linked, and Back works. Tabs are child routes. Whether a faceplate is a route or an overlay is open.
- State goes into the URL when a colleague opening the link would need it; hover, the zoom of a diagram and an expanded row stay in the component. The period of a trend is in the URL.
- A channel and its state live differently: alarms are always open, frames of an inspector only while its screen is.

## Diagrams

- A diagram is data: a scheme of nodes and links, symbols by kind, and a pure function from tags to statuses beside it (`feature/fault-injection/farm-diagram`).
- A switch position is two bits: open, closed, intermediate, faulty, plus quality. Position is shown by shape as well as colour, because colour conventions differ between countries.
- Control (stage 2): a click selects → "Select" → confirmation → "Execute" → wait for the position from telemetry. The server checks interlocks; the screen says why a command is refused.
