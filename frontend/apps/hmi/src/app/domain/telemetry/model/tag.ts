export const DATA_QUALITIES = ['Good', 'Uncertain', 'Bad'] as const;

export type DataQuality = (typeof DATA_QUALITIES)[number];

export const QUALITY_REASONS = [
    'None',
    'NoDataYet',
    'CommFailure',
    'ConfigError',
    'InvalidValue',
    'DeviceStale',
    'InternalError',
    'DeviceUnreachable',
    'SourceError',
] as const;

export type QualityReason = (typeof QUALITY_REASONS)[number];

export interface TagValue {
    readonly name: string;
    readonly value: number | null;
    readonly unit: string;
    readonly source: string;
    readonly quality: DataQuality;
    readonly reason: QualityReason;
    readonly sourceTimestamp: Date | null;
    readonly receivedTimestamp: Date | null;
}

/** The changes that lead from the state at `previous` to the state at `sequence`; each tag once. */
export interface TagChanges {
    readonly previous: number;
    readonly sequence: number;
    readonly changes: readonly TagValue[];
}

export interface TagSnapshot {
    readonly sequence: number;
    readonly tags: readonly TagValue[];
}
