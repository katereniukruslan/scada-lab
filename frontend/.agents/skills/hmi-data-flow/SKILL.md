---
name: hmi-data-flow
description: Loadable, stores, resources, commands, polling, live channels, the URL as state and API changes. Use before touching domain/, core/channels, or core/requests, and before showing server data in a component.
---

# HMI data flow

The picture, layer by layer and by domain: [frontend-data-flow.md](../../../../docs/frontend-data-flow.md).

## Who owns a value

| Value                                                      | Owner                                     |
| ---------------------------------------------------------- | ----------------------------------------- |
| Live data; shared data without parameters                  | A SignalStore in `domain/<name>/state`    |
| A read with parameters                                     | A resource, from a function of the domain |
| What a colleague opening the link needs: tag, period, page | The URL, through `PAGE_URL`               |
| The same data prepared for one screen                      | `computed` in the component               |
| Typed, not sent yet                                        | The form                                  |
| Hover, zoom, an expanded row                               | The component                             |

## What is the same thing

One answer for `@for … track`, the key of a command and the key of a `Map`:

| Thing                  | Is the same while                     |
| ---------------------- | ------------------------------------- |
| Tag                    | `name` is                             |
| Turbine, feeder        | `id` is                               |
| Row of an alarm        | `id` and `number` are: `occurrence()` |
| A read with parameters | All its parameters are                |

## Reading server data

Every store and resource gives a `Loadable<T>`: `loading`, `error`, `result`, `stale`. Never infer the state from `null`, an empty list or a flag beside the data. `null` is a fact inside a result: an alarm that is not over.

| Need                                   | Use                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Draw a block                           | `*hmiLoaded` with the whole `Loadable`: it marks old data by itself                                                 |
| Change the value, keep the state       | `Loadable.map`                                                                                                      |
| A value outside a block, or a decision | `Loadable.lastKnownOr(data, fallback)`, and every place that shows it looks old too: `hmi-stale`                    |
| Another text for every state           | A `Record` by `state`                                                                                               |
| Another behaviour for every state      | `switch`                                                                                                            |
| Say why data are missing or old        | `[notice]` of `<hmi-screen-frame>`: `telemetryNotice`, `loadableNotice`, joined with `??`, the most important first |

`*hmiLoaded` takes a list, so map a page first: `<tbody *hmiLoaded="alarms(); empty: texts.none; let list">`. Controls stay outside it.

**A tag:** only a `Good` `TagValue` has `value`, the others have `last`. Decide on `value`, show `TagValue.lastKnown(tag)` with its quality, make one only with `TagValue.of()`, in tests too.

## Asking the server

- **A resource that refreshes** is `refreshedResource`: `everyMs` is the time, `refreshOn` the event. One option does not switch another off.
- **The domain says which event matters:** its own stream, or `CONNECTION_RESTORED`.
- **An answer is checked at the edge:** REST by the generated types, a hub message by a Zod schema in `api/`.
- **The API changed?** `pnpm api:generate`, read the diff, never edit `libs/api/generated/`.

## Commands

- **What is on its way is `busyKeys()`** (`core/requests`), one per store: `track(key)` in the pipe of the request. The key is free again with an answer, an error, a timeout or a cancel.
- **The key says which button waits:** the id; several fields joined when the id is not enough (`occurrence(alarm)`); a word when there is one such action, then its type is given: `busyKeys<'login' | 'logout'>()`.
- **When the result comes with the data, not with the answer,** the command runs until the data show it. `AlarmsStore` waits for a list in which the alarm is acknowledged, `LabStore` for the list asked for after the command.
- **A command is never repeated by itself** (CMD-1): after a timeout nobody knows whether it was carried out.
- **A refusal is beside the data,** as a text (`acknowledgeError`); the `Loadable` does not change.
- **A button that changes something asks for its permission,** never for a role: `may = inject(MAY)`, then `may('alarms.acknowledge')` in the template. `SessionStore` is only for who is logged in. Whether a person may see the plant is asked once, in `app.guards.ts`: a new screen does nothing.
- **The button is a courtesy.** The server decides who may do it and whether it is allowed.

## Rejected

| Approach                                                       | Why                                                                                       |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A flag set before a request and cleared in its callbacks       | Error, timeout and cancel each need their own line, and one is forgotten                  |
| One boolean for several requests                               | The first that ends clears it for all                                                     |
| An object or the index of a row as a key                       | A new list has new objects in another order: the wrong button wakes up                    |
| Ending an acknowledgement with the HTTP answer                 | The list is still old: the button wakes up and can be pressed again                       |
| A pure `…Sync` for every store                                 | `TelemetrySync` joins changes; a store that gets the whole list has only a line to decide |
| An `effect` that copies a signal                               | The copy is late and loses its `stale`                                                    |
| `ConnectionStore` in a domain or a screen                      | The connection says nothing about the data; the store knows that                          |
| `inject()` inside a shared function for what some callers need | Works for everybody and is seen by nobody: make it an option                              |
