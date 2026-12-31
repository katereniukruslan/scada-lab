---
name: hmi-code-style
description: Names, types, functions, classes, texts, time and comments in the TypeScript of the HMI. Use before writing or renaming anything in a .ts file under apps/ or libs/.
---

# HMI code style

Prettier and lint hold the layout and most of the style; their messages say what to do. No `eslint-disable`: if a rule is in the way, we discuss the rule. This skill has what they cannot see.

## Names

- **One thing, one word; one word, one thing.** Before a new word, look whether the thing already has one:

| Word                          | Means                                                                |
| ----------------------------- | -------------------------------------------------------------------- |
| `Display`                     | A component that shows a value                                       |
| `Notice`                      | A level and a text for the operator                                  |
| `Message`                     | Data for a program                                                   |
| `link`                        | Leads to another screen                                              |
| `url`                         | Where a page is                                                      |
| `address`                     | A register in a device                                               |
| `connection`                  | With the server                                                      |
| `busy`                        | Waits for the answer to its request: `busyKeys`, `isBusy`, `hmiBusy` |
| `Format`                      | Turns a value into text                                              |
| `stale`, `last`, `lastKnown…` | Old data, and their value                                            |

- The name of a function says what comes out (`Loadable.toStale`), not when it is called.
- A function that calls `inject()` starts with `inject` (`injectRetrySchedule`).
- **Files:** `<name>.<role>.ts` when the role helps: `.component`, `.directive`, `.store`, `.resource`, `.api`, `.schema`, `.mapper`, `.provider`, `.interceptor`, `.guards`, `.config`, `.texts`, `.routes`. Never `.service`, `.model`, `.utils`, `.helpers`: they say nothing.

## Which form

| There is                                     | Write                                               | Example                           |
| -------------------------------------------- | --------------------------------------------------- | --------------------------------- |
| A function whose name is clear alone         | A `function`                                        | `screenLink`                      |
| Functions about one type or one thing        | An object with its name                             | `Loadable.map`, `trendPeriod.fit` |
| What one union means in another              | A `Record` with every member, no function around it | `VALUE_STATES`                    |
| A little state and a few functions around it | A function that returns them (a closure)            | `busyKeys()`                      |
| Something injected                           | A class                                             | `LoadingBlocks`                   |
| State too large for one function             | A class                                             | `TrendCursor`, `RetrySchedule`    |

Named functions are `function`; arrows are for callbacks.

## Values

- **Missing data is `null` and an explicit "no data",** never `?? 0`.
- **An object by default, a tuple where the order needs no explanation:** a list of known words (`ALARM_PRIORITIES`), a pair for a `Map`, `[dx, dy]`. Always `readonly` in a type, with names when it is exported (`Direction` in `libs/mimic`). `[to, from]` compiles as well as `[from, to]`, so what another file calls returns `{ from, to }`.
- **From outside comes `unknown`,** and a parser narrows it. `as const` is fine, `as` is not.
- **A `switch` over a union names every member, without `default`,** so a new member from the server fails lint where it is not handled.
- **The present moment is `NOW`** (`core/time`), in `model/` a parameter. It is the clock of the workstation: measure a length of time with `performance.now()`.
- **A time is written by `TIME_FORMAT`,** never with a zone or a format of its own.

## Texts

UI text is in a `*.texts.ts` beside its consumer, route titles in `route.texts.ts`. A text with parameters is a function that gives the whole sentence, not pieces to join.

## Comments

Rare: only where the code alone would be misread.

| Write                                 | Do not write                                         |
| ------------------------------------- | ---------------------------------------------------- |
| A workaround, and for what            | What the code says                                   |
| An order that matters                 | What it was before: git has it                       |
| A rule of the domain, with its source | A number of things, or "the line above": they change |

## Rejected

| Approach                                               | Why                                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| A class for every bit of state                         | `this` and `private` for three functions; a closure hides the state for real |
| Constructor parameter properties                       | `erasableSyntaxOnly`: TypeScript may only add types                          |
| A general name such as `domain` for a part of a string | It already means a folder and a layer; the parameter is `name`               |
