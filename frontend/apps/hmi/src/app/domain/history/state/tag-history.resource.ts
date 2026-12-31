import { inject, type Signal } from '@angular/core';

import { CONNECTION_RESTORED } from '../../../core/channels';
import type { Loadable } from '../../../core/loadable';
import { refreshedResource } from '../../../core/requests';
import { NOW } from '../../../core/time';
import { describeHistoryError } from '../api/describe-history-error';
import { HistoryApi } from '../api/history.api';
import { mayGrow, type TagHistory, type TagHistoryQuery } from '../model/tag-history';

const REFRESH_MS = 5_000;

export function tagHistoryResource(query: Signal<TagHistoryQuery | null>): Signal<Loadable<TagHistory>> {
    const api = inject(HistoryApi);
    const now = inject(NOW);

    return refreshedResource({
        params: query,
        load: (params) => api.get(params),
        describeError: describeHistoryError,
        mayChange: ({ period }) => mayGrow(period, now()),
        everyMs: REFRESH_MS,
        refreshOn: inject(CONNECTION_RESTORED),
    });
}
