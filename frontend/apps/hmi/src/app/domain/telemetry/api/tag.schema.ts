import * as z from 'zod/mini';

import { DATA_QUALITIES, QUALITY_REASONS, type TagDelta } from '../model/tag';
import { toTagDelta } from './telemetry.mapper';

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

const timestamp = z.nullable(z.iso.datetime({ offset: true }));

const tagValue = z.object({
    name: z.string(),
    value: z.nullable(z.number()),
    unit: z.string(),
    source: z.string(),
    quality: z.enum(DATA_QUALITIES),
    reason: z.enum(QUALITY_REASONS),
    sourceTimestamp: timestamp,
    receivedTimestamp: timestamp,
});

const tagChanged = z.object({
    sequence: z.int().check(z.nonnegative()),
    tag: tagValue,
});

export type TagValueWire = z.output<typeof tagValue>;
export type TagChangedWire = z.output<typeof tagChanged>;

export function parseTagChanged(input: unknown): ParseResult<TagDelta> {
    const result = tagChanged.safeParse(input);

    if (result.success) {
        return { ok: true, value: toTagDelta(result.data) };
    }
    const error = result.error.issues
        .map((issue) => `${issue.path.length > 0 ? issue.path.map(String).join('.') : '(message)'}: ${issue.message}`)
        .join('; ');

    return { ok: false, error };
}
