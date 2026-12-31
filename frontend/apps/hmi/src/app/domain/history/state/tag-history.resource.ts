import { inject, type Signal } from '@angular/core';

import type { Loadable } from '../../../core/loadable';
import { refreshedResource } from '../../../core/resource';
import { NOW } from '../../../core/time';
import { HistoryApi } from '../api/history.api';
import { mayGrow, type TagHistory, type TagHistoryQuery } from '../model/tag-history';
import { describeHistoryError } from './describe-history-error';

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
