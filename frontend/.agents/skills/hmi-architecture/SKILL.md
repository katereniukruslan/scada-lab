---
name: hmi-architecture
description: Choose where frontend code belongs and check eager and lazy imports before adding or moving files.
---

# hmi-architecture

Read docs/frontend-architecture.md and ADR-0041 from the repository root. Start in apps/hmi/src/app.

## Placement

- Keep application wiring in app.config.ts and top-level route metadata in app.routes.ts. A store or connection of the plant goes to the providers of the shell route in app.routes.ts, not to the root: only what the login page needs is `providedIn: 'root'`.
- Put infrastructure shared across domains in core/ and route frames in layout/<name>/.
- Keep domain rules in domain/<name>/model/, transport in api/ and shared domain state in state/. Import the domain through its index.ts.
- Keep a screen and its private components, signals and orchestration in feature/<name>/. Features cannot import each other.
- A screen connects the address, stores and parts; a part has inputs and outputs. When to split a component: “A screen connects, its parts show” in docs/frontend-architecture.md.
- When a second consumer appears, move generic presentation to ui/ and reusable domain-aware presentation to pattern/<name>/. When one consumer is left, move it back to that feature. Nothing goes there in advance, except indicators (`<name>-indicator`) and diagram symbols (`<name>.symbol.ts`, exported with their ports): indicators live in ui/, symbols in ui/symbols/ with its own index.ts, outside the startup bundle. Keep frame-only components in layout/.
- In `pattern/`, `feature/`, `layout/` and `ui/`, keep helpers and their tests beside the component that uses them. Place shared helpers at the nearest common module root. Avoid a separate `model/` folder in these layers.
- Apart from ui/symbols/, keep `ui/` flat with one folder per component, or per group of directives that work together (`ui/field/`), and only `index.ts` at the root. Put each component’s labels in its own `*.texts.ts` catalog. Keep component styles local and place shared classes and tokens in `apps/hmi/src/styles/` (one file per kit element).
- Before adding an `inject` to a shared function in core/, ask whether every caller needs it. If not, it is an option that the caller passes. See “Requests and the connection do not know each other” in docs/frontend-architecture.md.
- Use model/ in core only for a distinct group of infrastructure contracts and pure rules, as in core/channels. Keep small modules flat.
- Keep domain-to-UI conversions in the consuming presentation code. pattern/telemetry exports two tables, VALUE_STATES and QUALITY_REASON_TEXTS. Use a typed `Record` directly, without a function around it or a test that repeats it. See “Inside a slice” in docs/frontend-architecture.md.

## Loading

A layout loads with its consumer. Shell and the login page load through `loadComponent` in app.routes.ts. A feature or route group can have its own frame in `layout/<name>/`. To keep it lazy, load the frame through `loadComponent` in the parent route and render child routes through `<router-outlet />`. Keep the frame out of startup imports.

Trace runtime imports from app.component.ts, app.config.ts and app.routes.ts. Static dependencies retained by the build are eager on these paths. Keep feature entry points lazy via loadChildren. Static imports inside a lazy route can stay lazy. Check for other paths through the shell, providers and public exports. A root service lifetime alone does not determine bundle placement.

For example, provideTelemetryApi is wired at startup. Check individual dependencies before generalizing to all telemetry code. Do not introduce eager/ or lazy/ directories. Run pnpm check:agents --build after changing loading boundaries and inspect initial and lazy chunks.
