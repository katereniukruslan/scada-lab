// The only place that knows both shapes: the wire (REST DTO, hub message) and our model.
// Design: anti-corruption layer — a change of the contract changes this file, not the store or the screens.
import type { TagSnapshotResponse } from '@scadalab/api-client/telemetry';

import type { TagValue } from '../model/tag';
import type { TagDelta, TagSnapshot } from '../model/tag-messages';
import type { TagChangedWire, TagValueWire } from './hub-messages';

/** Precondition: the input passed the schema (REST: the generated client) — timestamps are valid ISO 8601. */
export function toTagValue(wire: TagValueWire): TagValue {
    return {
        name: wire.name,
        value: wire.value,
        unit: wire.unit,
        quality: wire.quality,
        reason: wire.reason,
        sourceTimestamp: toDate(wire.sourceTimestamp),
        receivedTimestamp: toDate(wire.receivedTimestamp),
    };
}

/**
 * GET /api/v1/tags → our snapshot (ADR-0006). The generated DTO is passed where the hub's wire type is expected:
 * if the two contracts drift apart, this line stops compiling (ADR-0015).
 */
export function toTagSnapshot(dto: TagSnapshotResponse): TagSnapshot {
    return { sequence: dto.sequence, tags: dto.tags.map((tag) => toTagValue(tag)) };
}

export function toTagDelta(wire: TagChangedWire): TagDelta {
    return { sequence: wire.sequence, tag: toTagValue(wire.tag) };
}

function toDate(text: string | null): Date | null {
    return text === null ? null : new Date(text);
}
