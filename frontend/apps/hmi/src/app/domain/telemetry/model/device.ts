import type { TagValue } from './tag';

export interface DeviceTags {
    readonly device: string;
    readonly tags: readonly TagValue[];
}

export function deviceOf(tagName: string): string | null {
    const dot = tagName.indexOf('.');

    return dot > 0 ? tagName.slice(0, dot) : null;
}

export function groupByDevice(tags: readonly TagValue[]): readonly DeviceTags[] {
    const groups = new Map<string, TagValue[]>();

    for (const tag of tags) {
        const device = deviceOf(tag.name);

        if (device !== null) {
            groups.set(device, [...(groups.get(device) ?? []), tag]);
        }
    }

    return [...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([device, deviceTags]) => ({ device, tags: deviceTags }));
}
