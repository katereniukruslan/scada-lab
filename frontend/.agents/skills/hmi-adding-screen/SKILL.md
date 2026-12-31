---
name: hmi-adding-screen
description: Step by step from an empty folder to a new routed screen with data, states, tests and a menu entry. Use when a task adds a screen or changes a *-screen component.
---

# Adding a screen

In this order; `feature/tags` is the smallest example, `feature/overview` joins two domains.

| #   | Step                                                                                   | Skill                               | Done when                                                    |
| --- | -------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------ |
| 1   | Path in `SCREEN_PATHS`; title and description in `route.texts.ts`                      | `hmi-routing`                       | No path is written as a string                               |
| 2   | Data: an existing store, or a new domain with `api/`, `state/`, `index.ts`             | `hmi-data-flow`, `hmi-architecture` | It gives a `Loadable`, its spec covers failure and recovery  |
| 3   | `feature/<name>/`: `index.ts`, `<name>.routes.ts`, `<name>.texts.ts`, `<name>-screen/` | `hmi-architecture`                  | `index.ts` exports only the routes                           |
| 4   | Content in `<hmi-screen-frame [notice]="notice()">`                                    | `hmi-angular`                       | The structure stands before the data come                    |
| 5   | Values in `*hmiLoaded`, controls outside it                                            | `hmi-data-flow`                     | Loading, error, empty and stale each look different          |
| 6   | Style from the kit                                                                     | `hmi-styles`                        | Both themes, nothing moves when data come                    |
| 7   | Lazy route in `app.routes.ts` with `describeScreen`                                    | `hmi-routing`                       | It is in the menu, its URL opens directly                    |
| 8   | Spec of the screen                                                                     | `hmi-unit-tests`                    | The states of step 5 are tested                              |
| 9   | `pnpm check:agents --build`                                                            |                                     | Green; a lazy chunk of its own, the initial one did not grow |

A screen that sends commands also needs step 5 with a refused and a hanging command: section "Commands" of `hmi-data-flow`.
