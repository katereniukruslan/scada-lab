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

export interface TagInfo {
    readonly name: string;
    readonly unit: string;
    readonly source: string;
}

interface Measured {
    readonly sourceTimestamp: Date;
    readonly receivedTimestamp: Date;
}

interface NeverMeasured {
    readonly sourceTimestamp: null;
    readonly receivedTimestamp: null;
}

type UnreliableReason = Exclude<QualityReason, 'None'>;

/** Only a Good tag has a `value`. Whoever reads another one has to write `last`, or it does not compile (TAG-9). */
export type TagValue = TagInfo &
    (
        | ({ readonly quality: 'Good'; readonly reason: 'None'; readonly value: number } & Measured)
        | ({
              readonly quality: 'Uncertain' | 'Bad';
              readonly reason: UnreliableReason;
              readonly last: number;
          } & Measured)
        | ({ readonly quality: 'Bad'; readonly reason: UnreliableReason; readonly last: null } & NeverMeasured)
    );

export interface TagReading extends TagInfo {
    readonly value: number | null;
    readonly quality: DataQuality;
    readonly reason: QualityReason;
    readonly sourceTimestamp: Date | null;
    readonly receivedTimestamp: Date | null;
}

/** Refuses what breaks TAG-1, TAG-3, TAG-4 or TAG-7, as the constructor of the server does. */
function of(reading: TagReading): TagValue {
    const { name, unit, source, value, quality, reason, sourceTimestamp, receivedTimestamp } = reading;
    const info = { name, unit, source };

    if (value === null) {
        if (quality !== 'Bad' || reason === 'None' || sourceTimestamp !== null || receivedTimestamp !== null) {
            throw contradiction(reading);
        }

        return { ...info, quality, reason, last: null, sourceTimestamp, receivedTimestamp };
    }
    if (!Number.isFinite(value) || sourceTimestamp === null || receivedTimestamp === null) throw contradiction(reading);
    const measured = { sourceTimestamp, receivedTimestamp };

    if (quality === 'Good') {
        if (reason !== 'None') throw contradiction(reading);

        return { ...info, quality, reason, value, ...measured };
    }
    if (reason === 'None') throw contradiction(reading);

    return { ...info, quality, reason, last: value, ...measured };
}

function lastKnown(tag: TagValue): number | null {
    return tag.quality === 'Good' ? tag.value : tag.last;
}

function contradiction({ name, value, quality, reason }: TagReading): Error {
    return new Error(
        `${name}: ${quality} with reason ${reason} and value ${String(value)} is not possible (ADR-0002).`,
    );
}

export interface TagChanges {
    readonly previous: number;
    readonly sequence: number;
    readonly changes: readonly TagValue[];
}

export interface TagSnapshot {
    readonly sequence: number;
    readonly tags: readonly TagValue[];
}

export type TagsByName = ReadonlyMap<string, TagValue>;

/** What the page knows now: a snapshot with every later change in it. */
export interface KnownTags {
    readonly sequence: number;
    readonly tags: TagsByName;
}

export function tagsByName(tags: readonly TagValue[]): TagsByName {
    return new Map(tags.map((tag) => [tag.name, tag]));
}

/** For a list that a person reads. */
export function inNameOrder(tags: TagsByName): readonly TagValue[] {
    return [...tags.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export const TagValue = { of, lastKnown };
