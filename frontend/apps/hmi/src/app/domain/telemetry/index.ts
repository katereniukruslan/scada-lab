// Public API of domain/telemetry: the domain's model and pure rules, and the store around them. api/ (wire shapes,
// Zod schemas, mapping, REST) stays inside; only its provider leaves, for app.config.ts.
export { deviceOf, groupByDevice, unreliableDevices } from './model/device';
export type { DeviceTags, UnreliableDevice } from './model/device';
export { silentSources } from './model/source';
export type { SilentSource } from './model/source';
export { provideTelemetryApi } from './api/telemetry.provider';
export { DATA_QUALITIES, lastKnownValue, QUALITY_REASONS, tagValue } from './model/tag';
export type { DataQuality, QualityReason, TagChanges, TagSnapshot, TagValue } from './model/tag';
export { lastKnownTags } from './state/last-known-tags';
export { TelemetryStore } from './state/telemetry.store';
