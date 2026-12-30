import type { TagSnapshotResponse } from '@scadalab/api/telemetry/model';

import { tagValue, type TagChanges, type TagSnapshot, type TagValue } from '../model/tag';
import type { TagsChangedWire, TagValueWire } from './tag.schema';

export function toTagValue(wire: TagValueWire): TagValue {
    return tagValue({
        name: wire.name,
        value: wire.value,
        unit: wire.unit,
        source: wire.source,
        quality: wire.quality,
        reason: wire.reason,
        sourceTimestamp: toDate(wire.sourceTimestamp),
        receivedTimestamp: toDate(wire.receivedTimestamp),
    });
}

export function toTagSnapshot(dto: TagSnapshotResponse): TagSnapshot {
    return { sequence: dto.sequence, tags: dto.tags.map((tag) => toTagValue(tag)) };
}

export function toTagChanges(wire: TagsChangedWire): TagChanges {
    return {
        previous: wire.previous,
        sequence: wire.sequence,
        changes: wire.changes.map((tag) => toTagValue(tag)),
    };
}

function toDate(text: string | null): Date | null {
    return text === null ? null : new Date(text);
}
