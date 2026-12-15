// Public API of the telemetry domain (ADR-0021): pure TypeScript, no Angular, no transport.
export { DATA_QUALITIES, QUALITY_REASONS } from './tag';
export type { DataQuality, QualityReason, TagValue } from './tag';
export type { TagDelta, TagSnapshot } from './telemetry-stream';
export { receiveDeltas, receiveSnapshot, startSync } from './telemetry-sync';
export type { SyncStep, TelemetrySync } from './telemetry-sync';
