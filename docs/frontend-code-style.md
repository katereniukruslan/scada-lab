# Frontend code style

How frontend code is written. Where it goes: [frontend-architecture.md](frontend-architecture.md).

Lint and Prettier check most of the style. What they do not say:

- **File names:** `<name>.<role>.ts` when the role helps (`.component`, `.store`, `.api`, `.schema`, `.mapper`, `.provider`, `.token`, `.config`, `.texts`, `.routes`); never `.service`, `.model`, `.utils`, `.helpers`. A component has `.component.ts`, `.template.html`, `.style.css` and its tests in one folder.
- **One thing, one word; one word, one thing.** `Display` is a component that shows a value, `Notice` a level and a text for the operator, `Message` data for a program, `link` leads to another screen, `connection` is with the server, `url` is where a page is, `address` a register in a device, `Format` turns a value into text. Old data are `stale`, their value is `last` or `lastKnown…`. The name of a function says what comes out (`Loadable.toStale`), not when it is called.
- **Functions about one type are in an object with its name:** `Loadable.map`, `TagValue.of`. Functions about one thing whose names are unclear alone are in an object too: `trendPeriod.fit`. A name clear by itself stays a function: `screenLink`.
- **State with a few functions around it is a function that returns them** (a closure): `runningCommands()`. A class is for what is injected, or for what is too large for one function: `TrendCursor`, `RetrySchedule`.
- **UI text** is in a `*.texts.ts` beside its consumer; a text with parameters is a function that gives the whole sentence. Route titles are in `route.texts.ts`.
- **A type parameter says what it stands for:** `TData`, `TParams`, not `T` and `P`; lint checks it.
- **No `as`,** parsers included: a parser narrows, it does not trust. `as const` is fine.
- **A `switch` over a union names every member, without `default`,** so a new member from the server fails lint where it is not handled.
- **The present moment is `NOW`** (`core/time`), or a parameter in `model/`; lint refuses `new Date()` and `Date.now()`. It is the clock of the workstation; a length of time is measured with `performance.now()`.
- **Missing data is `null` and an explicit "no data",** never `?? 0`.
- **A button whose result comes later** has `[hmiBusy]` (`ui/busy`) until the whole chain ends, so a double click never sends two commands. The store knows what runs from `runningCommands()` (`core/commands`): `track(key)` in the pipe of the request. `disabled` is for a button that cannot act at all: it would take the focus away.
- **Component tests go through a harness** (`*.harness.ts`) with methods in the language of the screen (`getValue()`, `isUnreliable()`); inside it elements are found by `data-testid`, in lower case. Pure functions, stores and parsers are tested directly.
- **An Angular runtime report (`NG0…`) fails the test** (`test-setup.ts`).
- **Comments are rare:** only where the code alone would be misread, such as a workaround, an order that matters or a rule of the domain. The rest is said by a name, a type, a test or a document. No `eslint-disable`: if a rule is in the way, we discuss the rule.
