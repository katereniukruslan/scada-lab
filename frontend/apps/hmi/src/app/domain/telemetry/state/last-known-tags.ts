import { lastKnownOr, mapLoadable, type Loadable } from '../../../core/loadable';
import type { TagSnapshot, TagValue } from '../model/tag';

export function lastKnownTags(data: Loadable<TagSnapshot>): readonly TagValue[] {
    return lastKnownOr(
        mapLoadable(data, ({ tags }) => tags),
        [],
    );
}
