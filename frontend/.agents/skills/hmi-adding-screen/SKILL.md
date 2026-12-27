---
name: hmi-adding-screen
description: New routed HMI screens.
---

# hmi-adding-screen

Read docs/frontend-architecture.md and the architecture, routing, Angular, data flow and style skills. Compare overview and tags. Create feature/<name>/<name>-screen/, a local text catalog, routes and an index. Connect domain data. Wrap the content in <hmi-screen-frame [status]="status()">; for live data `status = telemetryStatus()` (pattern/telemetry) says loading, error, stale data and silent sources, and `[class.hmi-stale]="data.state === 'stale'"` goes on the part with live values, not on controls. Render the structure before the data, "…" for values on their way, so that nothing moves when they come (ADR-0037). Switch over `state` of the data (hmi-data-flow); an empty `result` gets its own text in the content. Register the lazy route, and test meaningful behavior with hmi-unit-tests. Run pnpm check:agents --build.
