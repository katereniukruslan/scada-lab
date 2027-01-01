---
name: hmi-adding-screen
description: Step by step from an empty folder to a new routed screen with data, states, tests and a menu entry. Use when a task adds a screen or changes a *-screen component.
---

# Adding a screen

Use `feature/tags` for one domain and `feature/overview` for two.

1. Define the path in `SCREEN_PATHS` and metadata in `route.texts.ts` (hmi-routing).
2. Reuse an existing domain store or resource. Add a domain for a new subject. Test failure and recovery (hmi-data-flow).
3. Add `feature/<name>/` with `index.ts` exporting only routes, `<name>.routes.ts`, `<name>.texts.ts` and `<name>-screen/` (hmi-architecture).
4. Compose in `<hmi-screen-frame [notice]="notice()">`. Reserve layout before data arrive. Keep filters outside `*hmiLoaded` and actions with their rows (hmi-angular).
5. Apply kit styles and inspect both themes (hmi-styles).
6. Register lazy routes in `app.routes.ts` with `describeScreen`. Check the menu, direct URL and Back.
7. Test loading, error, empty and stale displays. For commands include refusal and a hanging request (hmi-unit-tests).
8. Run `pnpm check:agents --build`. Check the lazy chunk and explain initial growth.
