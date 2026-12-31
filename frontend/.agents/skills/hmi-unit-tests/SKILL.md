---
name: hmi-unit-tests
description: What to test and how - Vitest specs, harnesses, fakes, time and streams. Use before writing or changing a *.spec.ts or *.harness.ts.
---

# HMI unit tests

Vitest in jsdom, `*.spec.ts` beside its source. Test what can break: quality, missing values, the order of events, recovery, a second click. Not a constant table, a constructor or an adapter that only passes on.

| Tested                                   | How                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Pure function, parser                    | Directly                                                                                                                         |
| Store, resource                          | `TestBed`, a fake API whose answers are `Subject`s                                                                               |
| Component                                | `elements()` and `ELEMENTS`, see below; a harness only for steps that are hard to read                                           |
| A screen whose way to the server matters | The test plays the server: `HttpTestingController` behind `server.sendsAlarms(…)`, answers typed by `@scadalab/api/<name>/model` |
| Any other screen                         | `provideFake` of its stores                                                                                                      |
| Live stream                              | `FakeChannels` from `core/channels/testing`                                                                                      |
| Time                                     | `vi.useFakeTimers()`, and `NOW` as a provider                                                                                    |
| A type that must refuse something        | `@ts-expect-error` on the line above the error                                                                                   |

- **A mechanism is tested once, where it lives;** who uses it tests only its own settings. The pauses of `refreshedResource` are in its spec, that the history asks every 5 s is in the spec of the history.
- **In `api/` test what checks or converts an answer:** a schema, a mapper with a decision, a stream. Not what passes a call on or holds texts: such a test repeats the code. One case of an error text in the store or screen that shows it is enough.
- **A spec is beside the file it tests.** Several specs of one component, each about a behaviour and not about a file, go into its folder `test/`: `test/trend-chart-cursor.spec.ts`.
- **Temporary screens (`tmp/`) have no tests.**
- **The name of a test is a sentence about behaviour.** A test of an invariant starts with its number: `CMD-2: …` ([invariants.md](../../../../docs/invariants.md); `pnpm check:agents` looks for it).
- **An element is found by its `data-testid`:** `elements(host).get(ELEMENTS.chart)`. `ELEMENTS` is an object `as const` at the top of the spec, or in the harness if there is one: every id of the screen in one place. What repeats, such as a row, shares one id: `all(ELEMENTS.range)`.
- **`render()` gives the found elements the name of the component:** `const { banner } = await render(…)`, then `banner.text(ELEMENTS.lost)`. The host itself is `element`.
- **A harness is for an action of several steps, or a view that has to be put together, that many tests need:** `user.logIn(login, password)`, `screen.rows('now')`. What only reads a text or presses a button needs none, and one or two repeated steps are a function in the spec.
- **A role, a name and a class are checked, not used to find:** the id says nothing about them, so the name of an important button has its own `expect`. A diagram has its own `data-node` (`libs/mimic`), and a small part in `ui/` may be found by its tag.
- **A chart or a diagram has its own tests;** the test of a screen checks what the screen gives it.
- **A fake of a service is `provideFake(HistoryApi, { get })`** from `src/testing`: only the part the test needs, its names and types checked. The whole value of a token, a clock or an event, stays `useValue`.
- **A component with inputs is made by `renderComponent(TurbineTile, { turbine, telemetry })`** from `src/testing`, and changed by `await change({ telemetry })`: names and values are checked, `setInput` checks neither. A component without inputs: `TestBed.createComponent` and `hostElement(fixture)`.
- **A test host, a small component with a template, is for what needs one:** a directive, or content between the tags (`loaded.directive.spec.ts`).
- **`src/testing` has no file for every function:** a small helper goes into `index.ts`; a file of its own is for a large one.
- **No `as`;** `satisfies` checks an input object.
- **A report of Angular (`NG0…`) fails the test** (`testing/test-setup.ts`): find its cause.
- **jsdom has no layout:** no sizes, no contrast, no scroll. Those are looked at in a browser.

Run one file with `pnpm exec nx test hmi --include='**/<name>.spec.ts'`, at the end `pnpm check:agents`.
