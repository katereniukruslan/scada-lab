---
name: hmi-data-flow
description: Loadable, stores, resources, commands, polling, live channels, the URL as state and API changes. Use before touching domain/, core/channels, or core/requests, and before showing server data in a component.
---

# HMI data flow

## Who owns a value

Trace [the writer](../../../../docs/frontend/data-flow.md#ownership-and-reactivity). Share live data and parameterless plant reads in a domain SignalStore. Create parameterised resources per consumer. Keep shareable filters in `PAGE_URL`, unsent input in the form and transient selection in the component. Derive presentation with `computed`.

## What is the same thing

Check [identity](../../../../docs/frontend/data-flow.md#object-identity) on refresh, reorder and replacement. Use the same key for the same purpose. An alarm action follows `occurrence(alarm)`.

## Reading server data

- Keep `Loadable<T>` through `Loadable.map`. Distinguish an empty result from an unavailable list.
- Render blocks with `*hmiLoaded`. Map pages to arrays for empty text. Keep filters available during loading and row actions with their rows.
- Outside blocks, display `Loadable.lastKnownOr` only with an explicit stale marker on every copy (LIVE-2). Use `Record` for texts, `switch` for behaviour.
- Combine `telemetryNotice` and `loadableNotice` by priority with `??` in the screen frame.
- Build tags via `TagValue.of` even in tests. Decide only on `Good.value`. Show `TagValue.lastKnown(tag)` with quality.

## Asking the server

Use `refreshedResource`. Time (`everyMs`) and events (`refreshOn`) work together. The domain selects its stream or `CONNECTION_RESTORED`. Decide [how requests overlap](../../../../docs/frontend/data-flow.md#choosing-an-rxjs-operator).

REST types are static. Validate hub messages with Zod and enforce [domain guarantees](../../../../docs/frontend/architecture.md#where-a-type-becomes-trustworthy). Run `pnpm api:generate` for contract changes and review generated diffs.

## Commands

- Specify each action's [data requirements](../../../../docs/frontend/data-flow.md#alarms). Share the decision between UI and dispatch. Test stale input and replacement before dispatch (CMD-3).

- Name the [completion event](../../../../docs/frontend/data-flow.md#alarms). Use one `busyKeys` instance per store needing request tracking. Wrap the entire operation with `track(key)`. Lab includes refresh. Alarms keeps `_sent` until resolution, failure, confirmation deadline or reconnect.
- Separate independent keys by turbine, occurrence or action (`login`, `logout`). Keep errors beside data. Distinguish refusal from unknown outcome. Never automatically repeat a command (CMD-1).
- For protected actions check `may('alarms.acknowledge')` via `MAY`. Guards check `plant.read`. The server enforces permissions. Development Lab is separate (ADR-0035, ADR-0044).

## Rejected

| Approach | Why |
| --- | --- |
| Shared boolean or callback flags | Overlap and cancellation break them |
| HTTP success ends acknowledgement | List may still be old |
| Separate Sync for every store | Complete lists need little merging |
| Copy signals in effects | Copies can lag and lose freshness |
| Inject `ConnectionStore` into domains | Only their own streams establish freshness |
