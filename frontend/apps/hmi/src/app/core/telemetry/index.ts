// Public API of the telemetry folder of the app (ADR-0021): Angular and transport around the pure domain.
// The model itself is in @scadalab/domain/telemetry. api/ (wire shapes, Zod schemas, mapping, REST) stays inside;
// only its provider leaves, for app.config.ts.
export { provideTelemetryApi } from './api/provide-telemetry-api';
export { TagStore } from './tag-store';
export type { TagsState } from './tag-store';
export { TELEMETRY_STREAM } from './telemetry-stream';
export type { TelemetryStream } from './telemetry-stream';
