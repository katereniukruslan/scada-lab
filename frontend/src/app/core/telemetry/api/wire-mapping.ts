// The only place that knows both shapes: the wire (REST DTO, hub message) and our model.
// Design: anti-corruption layer — a change of the contract changes this file, not the store or the screens.
import type { TagChangedWire, TagValueWire } from './hub-messages';
import type { TagValue } from '../model/tag';
import type { TagDelta } from '../model/telemetry-stream';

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

export function toTagDelta(wire: TagChangedWire): TagDelta {
    return { sequence: wire.sequence, tag: toTagValue(wire.tag) };
}

function toDate(text: string | null): Date | null {
    return text === null ? null : new Date(text);
}
