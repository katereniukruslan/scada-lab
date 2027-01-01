import { Loadable } from '../../../core/loadable';
import type { KnownTags, TagsByName } from '../model/tag';

const NO_TAGS: TagsByName = new Map();

export function lastKnownTags(data: Loadable<KnownTags>): TagsByName {
    return Loadable.lastKnownOr(data, null)?.tags ?? NO_TAGS;
}
