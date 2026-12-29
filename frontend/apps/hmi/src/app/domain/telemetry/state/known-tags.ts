import { mapLoadable, valueOr, type Loadable } from '../../../core/loadable';
import type { TagSnapshot, TagValue } from '../model/tag';

export function knownTags(data: Loadable<TagSnapshot>): readonly TagValue[] {
    return valueOr(
        mapLoadable(data, ({ tags }) => tags),
        [],
    );
}
