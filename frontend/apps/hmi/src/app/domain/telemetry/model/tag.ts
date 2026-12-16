// The tag as the screens see it: our own model, not the wire shape (the mapper in the app's domain/telemetry/api/ builds it).
// Missing data is null, never 0 (CLAUDE.md, rule 2).

/** Data quality of a value (ADR-0002). Union instead of enum: the values are the strings the server sends. */
export const DATA_QUALITIES = ['Good', 'Uncertain', 'Bad'] as const;

export type DataQuality = (typeof DATA_QUALITIES)[number];

/** Why the quality is what it is. A new value is a major change of the contract (ADR-0018). */
export const QUALITY_REASONS = [
    'None',
    'NoDataYet',
    'CommFailure',
    'ConfigError',
    'InvalidValue',
    'DeviceStale',
] as const;

export type QualityReason = (typeof QUALITY_REASONS)[number];

export interface TagValue {
    readonly name: string;
    /** null when no value has been read yet; a lost connection keeps the last value with quality Bad. */
    readonly value: number | null;
    readonly unit: string;
    readonly quality: DataQuality;
    readonly reason: QualityReason;
    /** When the value first appeared at the source (report by exception); null before the first read. */
    readonly sourceTimestamp: Date | null;
    readonly receivedTimestamp: Date | null;
}
