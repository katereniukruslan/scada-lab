---
name: hmi-unit-tests
description: What to test and how - Vitest specs, harnesses, fakes, time and streams. Use before writing or changing a *.spec.ts or *.harness.ts.
---

# HMI unit tests

Use Vitest in jsdom. Put `*.spec.ts` beside its source. Group multiple behavioural specs for a component under `test/`. Skip `tmp/`. Name the behaviour in a sentence. Prefix [invariant](../../../../docs/invariants.md) tests with the ID (`CMD-2`).

## Choose the boundary

| Behaviour | Test with |
| --- | --- |
| Pure function, parser, mapper with decisions | Plain inputs |
| Store or resource | `TestBed` and fake API responses controlled by `Subject` |
| Stream | `FakeChannels` from `core/channels/testing` |
| Screen through HTTP | `HttpTestingController` behind `server.sendsAlarms(…)` and generated response types |
| Other screens | `provideFake` for stores |
| Time | `vi.useFakeTimers()` and a `NOW` provider |
| Invalid type | `@ts-expect-error` immediately above the error |

Exercise missing data, quality, ordering, recovery and repeated clicks. For commands try both HTTP and list arrival orders. Test a mechanism once at its owner. History tests its five-second setting while `refreshedResource` tests scheduling. Skip pass-through adapters and constant tables.

## Components and fakes

- Use `renderComponent(TurbineTile, { turbine, telemetry })` and `await change({ telemetry })` from `src/testing` for typed inputs. Without inputs use `TestBed.createComponent` and `hostElement(fixture)`. A host template is for directives or projected content.
- Find `data-testid` with `elements(host).get(ELEMENTS.chart)`. Declare IDs once in `ELEMENTS as const` in the spec or harness. Use `all` for repeated IDs. Assert names, roles and classes separately. Diagrams use `data-node`. Small UI parts may use tag selectors.
- Name returned helpers after the component (`const { banner } = await render(…)`). Use `element` for its host. Keep one-off steps local. Extract a harness for repeated sequences or reconstructed views such as `screen.rows('now')`.
- Test chart and diagram internals separately. Screen tests check their inputs.
- Fake only used methods with `provideFake(HistoryApi, { get })`. Use `useValue` for a whole token. Prefer `satisfies` over casts. Keep small shared helpers in `src/testing/index.ts`.

Investigate Angular diagnostics, which fail tests. Inspect layout, contrast and scrolling in a browser. Run one file with `pnpm exec nx test hmi --include='**/<name>.spec.ts'`.
