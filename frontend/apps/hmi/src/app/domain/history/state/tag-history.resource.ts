import { computed, inject, type Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { tap } from 'rxjs';

import { injectRetrySchedule } from '../../../core/channels';
import { isRetryable } from '../../../core/errors';
import { HistoryApi } from '../api/history.api';
import type { TagHistory, TagHistoryQuery } from '../model/tag-history';
import { describeHistoryError } from './describe-history-error';

export interface TagHistoryResource {
    /** `null` until the answer to this query comes: the history of another tag is never shown instead. */
    readonly history: Signal<TagHistory | null>;
    readonly error: Signal<string | null>;
    readonly isLoading: Signal<boolean>;
}

/** The history the query asks for; nothing while the query is `null`. Call it in an injection context. */
export function tagHistoryResource(query: Signal<TagHistoryQuery | null>): TagHistoryResource {
    const api = inject(HistoryApi);

    const answer = rxResource({
        params: () => query() ?? undefined,
        stream: ({ params }) =>
            api.get(params).pipe(
                tap({
                    next: () => {
                        retries.recovered();
                    },
                    error: (error: unknown) => {
                        if (isRetryable(error)) retries.failed();
                    },
                }),
            ),
    });
    const retries = injectRetrySchedule()(() => answer.reload());

    return {
        history: computed(() => (answer.hasValue() ? answer.value() : null)),
        // A repeated attempt keeps the reason on screen instead of flickering.
        error: computed(() => {
            const error = answer.error();

            return error === undefined ? null : describeHistoryError(error);
        }),
        isLoading: computed(() => answer.status() === 'loading'),
    };
}
