---
name: hmi-code-style
description: Names, types, functions, classes, texts, time and comments in the TypeScript of the HMI. Use before writing or renaming anything in a .ts file under apps/ or libs/.
---

# HMI code style

## Names

Reuse project vocabulary. `Display` shows a value. A `Notice` addresses an operator, a `Message` carries program data. A `link` leads to a screen, `url` locates a page, `address` locates a register. Use `connection` for the server link, `busy` for a pending action, `Format` for text conversion and `stale`, `last` or `lastKnown…` for old data.

Name a function for its result (`Loadable.toStale`). Prefix injection helpers with `inject` (`injectRetrySchedule`). Use `<name>.<role>.ts` where helpful, e.g. `.store`, `.mapper`, `.resource` or `.texts`. Avoid `.service`, `.model`, `.utils` and `.helpers`.

## Which form

| Need | Use |
| --- | --- |
| Named function | `function` declaration. Arrows for callbacks |
| Related operations | Named object (`trendPeriod.fit`) |
| Translate a union | Exhaustive `Record` (`VALUE_STATES`) |
| Small private state | Closure (`busyKeys`) |
| Injected service or substantial state | Class (`LoadingBlocks`, `TrendCursor`) |

## Model valid states

Use [algebraic data types](../../../../docs/frontend/architecture.md#product-and-sum-types). Before narrowing a model, name an impossible combination and a valid edge case to preserve. Keep independent facts in a product (disconnect can make a pending action unavailable). Group fields that are always present together. Discriminate alternatives with different required fields. Handle every union member explicitly without `default`.

Check external guarantees on every input path before narrowing. Preserve them in projections. Prefer a small structural parameter over copying fields into a new object. If a type adds no concrete guarantee, keep the simpler model.

## Values

- Parse external `unknown`. Avoid casts except `as const`. Missing data stays `null` with explicit missing text. Never substitute zero.
- Prefer objects for named fields (`{ from, to }`). Reserve readonly tuples for obvious order such as coordinates or map pairs. Label exported tuples.
- Inject `NOW` for workstation time and pass it into pure rules. Measure durations with `performance.now()`. Render time through `TIME_FORMAT`.

## Texts

Keep complete sentences and parameterised text functions in adjacent `*.texts.ts`. Titles belong in `route.texts.ts`.

## Comments

Explain surprising ordering, workarounds and domain sources. Avoid code narration, history and fragile line references.

## Rejected

| Approach | Why |
| --- | --- |
| Classes for tiny state | Closures already encapsulate it |
| Constructor parameter properties | Incompatible with `erasableSyntaxOnly` |
| Overloaded names | `domain` already denotes a layer |
