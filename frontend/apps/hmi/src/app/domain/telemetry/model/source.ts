import { deviceOf } from './device';
import type { TagValue } from './tag';

/** A data source that does not answer, and the devices whose tags are read from it. */
export interface SilentSource {
    readonly source: string;
    readonly devices: readonly string[];
}

/**
 * The sources that are silent: every tag of the source is Bad with `CommFailure` (ADR-0002, D9). One tag with any other
 * reason means that the source answered, so the fault is not in its link.
 */
export function silentSources(tags: readonly TagValue[]): readonly SilentSource[] {
    const answering = new Set<string>();
    const devices = new Map<string, Set<string>>();

    for (const tag of tags) {
        if (tag.reason !== 'CommFailure') {
            answering.add(tag.source);
        }
        const device = deviceOf(tag.name);
        const known = devices.get(tag.source) ?? new Set<string>();
        devices.set(tag.source, device === null ? known : known.add(device));
    }

    return [...devices.entries()]
        .filter(([source]) => !answering.has(source))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([source, names]) => ({ source, devices: [...names].sort((a, b) => a.localeCompare(b)) }));
}
