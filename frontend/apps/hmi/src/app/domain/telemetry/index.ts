// Public API of domain/telemetry: the domain's model and pure rules, and the store around them. api/ (wire shapes,
// Zod schemas, mapping, REST) stays inside; only its provider leaves, for app.config.ts.
export { deviceOf, groupByDevice } from './model/device';
export type { DeviceTags } from './model/device';
export { provideTelemetryApi } from './api/provide-telemetry-api';
export type { TagDelta, TagSnapshot } from './model/tag-messages';
export { DATA_QUALITIES, QUALITY_REASONS } from './model/tag';
export type { DataQuality, QualityReason, TagValue } from './model/tag';
export { TagStore } from './state/tag-store';
