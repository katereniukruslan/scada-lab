import { Loadable } from '../../../core/loadable';
import type { TagSnapshot, TagValue } from '../model/tag';

export function lastKnownTags(data: Loadable<TagSnapshot>): readonly TagValue[] {
    return Loadable.lastKnownOr(data, null)?.tags ?? [];
}
