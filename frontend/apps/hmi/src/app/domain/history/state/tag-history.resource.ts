import { inject, type Signal } from '@angular/core';

import { refreshedResource } from '../../../core/channels';
import type { Loadable } from '../../../core/loadable';
import { NOW } from '../../../core/time';
import { HistoryApi } from '../api/history.api';
import { mayGrow, type TagHistory, type TagHistoryQuery } from '../model/tag-history';
import { describeHistoryError } from './describe-history-error';

/** The history the query asks for, kept up to date while it can change. Call it in an injection context. */
export function tagHistoryResource(query: Signal<TagHistoryQuery | null>): Signal<Loadable<TagHistory>> {
    const api = inject(HistoryApi);
    const now = inject(NOW);

    return refreshedResource({
        params: query,
        load: (params) => api.get(params),
        describeError: describeHistoryError,
        mayChange: ({ period }) => mayGrow(period, now()),
    });
}
