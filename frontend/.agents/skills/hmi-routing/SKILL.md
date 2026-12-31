---
name: hmi-routing
description: Routes, guards, screen paths, links, query parameters and lazy loading. Use before changing app.routes.ts, app.guards.ts, a *.routes.ts file, or anything that reads or writes the address.
---

# HMI routing

| Need | Use | Not |
| --- | --- | --- |
| The path of a screen | `SCREEN_PATHS` in its route | A string |
| A link to a screen | `screenLink('trends')` | `'/trends'` |
| Query parameters another screen writes | `TREND_PARAMS`, `ALARM_PARAMS` in `core/navigation` | A string on each side |
| Read or change the address in a screen | `PAGE_URL` | `Router`, `ActivatedRoute` |
| Title, description, place in the menu | `describeScreen` and `route.texts.ts` | Text in the component |
| Where a session leads | The guards in `app.guards.ts` | A check in a screen |

- **A feature exports only its routes** and is loaded with `loadChildren`; a layout with `loadComponent`.
- **State goes into the URL** when a colleague opening the link would need it. A click changes the address, the data follow.
- **An address may be typed by hand:** check what is read, and fall back to the default.
- **When the connection is gone the screen stays.** Only a missing session leads to `/login`.

Done when the direct URL, Back, the title and a wrong parameter work, and `pnpm check:agents --build` shows the feature in a lazy chunk.
