import * as z from 'zod/mini';

import { describeIssues, type ParseResult } from '../../../core/channels';
import { DATA_QUALITIES, QUALITY_REASONS, type TagChanges } from '../model/tag';
import { toTagChanges } from './telemetry.mapper';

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

    if (!result.success) return { ok: false, error: describeIssues(result.error.issues) };

    try {
        return { ok: true, value: toTagChanges(result.data) };
    } catch (error) {
        // Every field is right, but together they contradict each other.
        return { ok: false, error: String(error) };
    }
}
