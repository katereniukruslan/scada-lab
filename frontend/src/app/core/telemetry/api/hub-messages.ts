// The trust boundary for hub messages: data arrives as unknown; the schema checks the wire shape, the mapper
// builds the model. Zod is used only in api/ (ADR-0007, ADR-0015 deviations 2026-12-14).
// Contract: docs/api/telemetry-hub-changelog.md, telemetry hub 1.0.0.
// Stage 1: the schema and the wire types come from generated/ (OpenAPI); the mapper and the tests stay.
import { z } from 'zod';
import { DATA_QUALITIES, QUALITY_REASONS } from '../model/tag';
import type { TagDelta } from '../model/telemetry-stream';
import { toTagDelta } from './wire-mapping';

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

// The server writes ISO 8601 with an offset ("2026-12-14T11:53:53.2706636+00:00"), null before the first read.
const timestamp = z.iso.datetime({ offset: true }).nullable();

// Unknown keys are dropped: a new field is a minor change, and an older client must keep working (ADR-0018).
const tagValue = z.object({
    name: z.string(),
    value: z.number().nullable(),
    unit: z.string(),
    quality: z.enum(DATA_QUALITIES),
    reason: z.enum(QUALITY_REASONS),
    sourceTimestamp: timestamp,
    receivedTimestamp: timestamp,
});

const tagChanged = z.object({
    sequence: z.int().nonnegative(),
    tag: tagValue,
});

/** The shape of a tag on the wire: an item of GET /api/v1/tags and the `tag` of TagChanged. Internal to the domain. */
export type TagValueWire = z.output<typeof tagValue>;
/** The argument of the hub message TagChanged. Internal to the domain. */
export type TagChangedWire = z.output<typeof tagChanged>;

/**
 * Parses the argument of the hub message `TagChanged`.
 * A failure is a value, not an exception: the store decides what a broken message means (a resync).
 */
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
