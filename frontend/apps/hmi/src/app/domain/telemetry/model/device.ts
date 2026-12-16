import type { TagValue } from './tag';

/** The tags of one field device, e.g. every `WTG01.*` tag. */
export interface DeviceTags {
    readonly device: string;
    readonly tags: readonly TagValue[];
}

/**
 * The device a tag belongs to: its name up to the first dot (`WTG01.ActivePower` → `WTG01`), the naming of tags in the
 * ubiquitous language ("Tag", `docs/concept/02-ubiquitous-language.md`). null for a name without a device part.
 *
 * Simplification: the device is read from the name, not sent by the server; if names stop following the rule, the
 * server should send the device with the tag (`docs/open-questions.md`).
 */
export function deviceOf(tagName: string): string | null {
    const dot = tagName.indexOf('.');

    return dot > 0 ? tagName.slice(0, dot) : null;
}

/** Tags grouped by device, devices in name order; a tag without a device part is left out. */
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
