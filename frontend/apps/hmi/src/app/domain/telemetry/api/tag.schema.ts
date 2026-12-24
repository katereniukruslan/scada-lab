import * as z from 'zod/mini';

import { DATA_QUALITIES, QUALITY_REASONS, type TagChanges } from '../model/tag';
import { toTagChanges } from './telemetry.mapper';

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

const sequence = z.int().check(z.nonnegative());

const tagsChanged = z.object({
    previous: sequence,
    sequence,
    changes: z.array(tagValue),
});

export type TagValueWire = z.output<typeof tagValue>;
export type TagsChangedWire = z.output<typeof tagsChanged>;

export function parseTagsChanged(input: unknown): ParseResult<TagChanges> {
    const result = tagsChanged.safeParse(input);

    if (result.success) {
        return { ok: true, value: toTagChanges(result.data) };
    }
    const error = result.error.issues
        .map((issue) => `${issue.path.length > 0 ? issue.path.map(String).join('.') : '(message)'}: ${issue.message}`)
        .join('; ');

    return { ok: false, error };
}
