import { mapLoadable, valueOr, type Loadable } from '../../../core/loadable';
import type { TagSnapshot, TagValue } from '../model/tag';

/** The tags received so far. For a view that shows its places before the values come and says the state apart. */
export function knownTags(data: Loadable<TagSnapshot>): readonly TagValue[] {
    return valueOr(
        mapLoadable(data, ({ tags }) => tags),
        [],
    );
}
