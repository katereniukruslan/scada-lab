// Public API of the telemetry domain: models only. api/ (wire shapes, schemas, mapping) stays inside (ADR-0014).
export type { DataQuality, QualityReason, TagValue } from './model/tag';
export type { TagDelta, TagSnapshot } from './model/telemetry-stream';
