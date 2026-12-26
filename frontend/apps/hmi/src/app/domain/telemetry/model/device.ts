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

/** A device with a tag that cannot be relied on, and the worst quality among its tags. */
export interface UnreliableDevice {
    readonly device: string;
    readonly quality: 'Uncertain' | 'Bad';
}

/** A tag that was not polled yet says nothing about its device. */
export function unreliableDevices(tags: readonly TagValue[]): readonly UnreliableDevice[] {
    const polled = tags.filter(({ quality, reason }) => quality !== 'Good' && reason !== 'NoDataYet');

    return groupByDevice(polled).map((group) => ({
        device: group.device,
        quality: group.tags.some(({ quality }) => quality === 'Bad') ? 'Bad' : 'Uncertain',
    }));
}
