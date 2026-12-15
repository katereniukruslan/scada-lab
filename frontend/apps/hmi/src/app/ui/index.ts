// Public API of ui: standalone components only, no domain types and no providers (ADR-0014); the kit behind them is
// ADR-0022, its providers are wired in app.config.ts.
export { StatusText } from './status-text/status-text';
export type { StatusLevel } from './status-text/status-text';
export { UtcTime } from './utc-time/utc-time';
export { ValueDisplay } from './value-display/value-display';
export type { ValueState } from './value-display/value-display';
