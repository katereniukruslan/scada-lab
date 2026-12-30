---
name: hmi-adding-screen
description: New routed HMI screens.
---

# hmi-adding-screen

Read docs/frontend-architecture.md and the architecture, routing, Angular, data flow and style skills. Compare overview and tags. Create feature/<name>/<name>-screen/, a local text catalog, routes and an index. Connect domain data. Wrap the content in <hmi-screen-frame [message]="message()"> (pattern/screen-frame); for live data `message = computed(() => telemetryMessage(this.store.data()))` (pattern/telemetry; join several with `??`) says loading, error, stale data and silent sources, and `*hmiLoaded` (pattern/loadable) draws the part with live values, not the controls: it marks stale ones and holds the place of missing ones. Render the structure before the data, "…" for values on their way, so that nothing moves when they come (ADR-0037). Switch over `state` of the data (hmi-data-flow); an empty `result` gets its own text in the content. Register the lazy route, and test meaningful behavior with hmi-unit-tests. Run pnpm check:agents --build.
