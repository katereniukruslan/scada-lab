# 0007. Third-party UI libraries behind own wrappers

- Status: Accepted (amended 2026-12-12); kit, import places and "used directly" amended by ADR-0022, then by ADR-0033 (approved Angular Aria and CDK entry points imported directly by the presentation layers)
- Date: 2026-12-12

## Context

UI kit (Siemens iX vs Angular Material/PrimeNG), chart library (ECharts/uPlot) and transport (SignalR) may change. Industrial HMIs also need their own semantics (quality, alarm colours) that libraries don't know.

## Decision

- **Wrap by meaning, not by component.** A wrapper exists where it adds something the library does not know: HMI value display with data quality, trend charts (a gap for `Bad`, never a zero), the realtime transport. Buttons, inputs, dialogs and tables get no 1:1 wrappers: the kit is used directly.
- Imports of UI kits, chart libraries and `@microsoft/signalr` are allowed only in the folders that own them: `ui/` (charts in `ui/charts/`), `layout/` and `core/realtime/`. Features, patterns and domains in `core/` never import them. Enforced with ESLint `no-restricted-imports`. The folder layout itself is fixed by ADR-0014.
- `ui/` components take display types of their own (`state: 'reliable' | 'questionable' | 'unreliable'`, `TrendSeries`), never library types and never domain types such as `TagValue`. Mapping domain to display happens in `core/<domain>/` and `pattern/`.
- Services behind interfaces + `InjectionToken` (e.g. `TELEMETRY_STREAM`: SignalR or replay).
- Colours via own CSS tokens `--hmi-*` mapped to library tokens in one file.

## Consequences

- Replacing a library touches `ui/`, `layout/` and `core/realtime/`, not features.
- No pass-through wrappers to maintain: a 1:1 wrapper must re-expose every input, keyboard and focus behaviour and form integration of the library component, which amounts to writing a UI kit.
- Replay mode for the static demo (GitHub Pages) is just another `TelemetryStream` implementation.
- Don't wrap Angular, RxJS or things used in one place only.

## Amendment 2026-12-12

The first version listed `ui/`, `charts/` and `core/transport/` as wrapper folders and let wrappers take `TagValue`. `docs/frontend-architecture.md` read that as one wrapper per kit component (`app-button`, `app-table`, `app-dialog`). Narrowed after the frontend architecture discussion: a wrapper must carry meaning, `ui/` knows no domain types, and folders follow the new layout.

## Deviations

- 2026-12-14 — **Zod is used without a wrapper**, only in `core/<domain>/api/`. It is a tool at the trust boundary, like RxJS, not a UI or transport library whose replacement we must keep cheap: a schema is the parser itself, and a wrapper would only repeat its API. Schemas stay inside the domain; only models leave it, so replacing Zod touches the `api/` folder of each domain and nothing else (ADR-0015, deviation of the same date).
- 2026-12-15 — `core/realtime/` is now `core/scada-link/` (ADR-0014, Deviations); `@microsoft/signalr` is allowed only there.
- 2026-12-15 — the transport is wrapped as a port: `RealtimeChannels` (abstract class, DI token) in `core/realtime/`; SignalR only in `core/realtime/signalr/`. Replacing it is a new subclass and one line in `provideRealtime()`; the server's hub changes too, since SignalR is a protocol on both sides (ADR-0014, Deviations).
