---
name: hmi-adding-screen
description: New routed HMI screens.
---

# hmi-adding-screen

Read docs/frontend-screens.md and the architecture, routing, Angular, data flow and style skills. Compare overview and tags. Create feature/<name>/<name>-screen/, a local text catalog, routes and an index. Connect domain data. Wrap live data in <hmi-telemetry-frame>: it owns the status line for loading, error, stale data and silent sources. Render the structure before the data, "…" for values on their way, so that nothing moves when they come (ADR-0037). Handle the empty state in the content. Register the lazy route, update the inventory and test meaningful behavior with hmi-unit-tests. Run pnpm check:agents --build.
