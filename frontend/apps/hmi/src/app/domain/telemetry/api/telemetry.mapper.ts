import type { TagSnapshotResponse } from '@scadalab/api-client/telemetry';

import type { TagDelta, TagSnapshot, TagValue } from '../model/tag';
import type { TagChangedWire, TagValueWire } from './tag.schema';

export function toTagValue(wire: TagValueWire): TagValue {
    return {
        name: wire.name,
        value: wire.value,
        unit: wire.unit,
        source: wire.source,
        quality: wire.quality,
        reason: wire.reason,
        sourceTimestamp: toDate(wire.sourceTimestamp),
        receivedTimestamp: toDate(wire.receivedTimestamp),
    };
}

export function toTagSnapshot(dto: TagSnapshotResponse): TagSnapshot {
    return { sequence: dto.sequence, tags: dto.tags.map((tag) => toTagValue(tag)) };
}

export function toTagDelta(wire: TagChangedWire): TagDelta {
    return { sequence: wire.sequence, tag: toTagValue(wire.tag) };
}

function toDate(text: string | null): Date | null {
    return text === null ? null : new Date(text);
}
