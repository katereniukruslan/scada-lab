import { computed, inject, type Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { catchError, defer, map, of, race, repeat, scan, take, takeWhile, timeout, timer, type Observable } from 'rxjs';

import { PageActivity } from '../../../core/browser';
import { CHANNEL_CONFIG } from '../../../core/channels';
import { isRetryable } from '../../../core/errors';
import { HistoryApi } from '../api/history.api';
import type { TagHistory, TagHistoryQuery } from '../model/tag-history';
import { describeHistoryError } from './describe-history-error';

const REFRESH_MS = 5_000;

export interface TagHistoryResource {
    /**
     * `null` until the answer to this query comes: the history of another tag is never shown instead. After a failed
     * refresh, the last one that came; `error` says so.
     */
    readonly history: Signal<TagHistory | null>;
    readonly error: Signal<string | null>;
    readonly isLoading: Signal<boolean>;
}

interface Answer {
    readonly history: TagHistory | null;
    readonly error: string | null;
    /** The same request would be refused again. */
    readonly isFinal: boolean;
}

/**
 * The history the query asks for, asked for again 5 s after every answer or failure; nothing while the query is `null`.
 * A hidden page does not ask, a page that is shown again asks at once. Call it in an injection context.
 */
export function tagHistoryResource(query: Signal<TagHistoryQuery | null>): TagHistoryResource {
    const api = inject(HistoryApi);
    const page = inject(PageActivity);
    const { requestTimeoutMs } = inject(CHANNEL_CONFIG);

    const ask = (params: TagHistoryQuery): Observable<Answer> =>
        defer(() => api.get(params)).pipe(
            timeout(requestTimeoutMs), // a server that hangs must not stop the refresh
            map((history) => ({ history, error: null, isFinal: false })),
            catchError((error: unknown) =>
                of({ history: null, error: describeHistoryError(error), isFinal: !isRetryable(error) }),
            ),
        );

    const pause = (): Observable<unknown> =>
        (page.isHidden() ? page.wakeUps : race(timer(REFRESH_MS), page.wakeUps)).pipe(take(1));

    const answer = rxResource({
        params: () => query() ?? undefined,
        stream: ({ params }) =>
            ask(params).pipe(
                repeat({ delay: pause }),
                takeWhile(({ isFinal }) => !isFinal, true),
                scan((last, next) => (next.error === null ? next : { ...next, history: last.history })),
            ),
    });

    return {
        history: computed(() => answer.value()?.history ?? null),
        error: computed(() => answer.value()?.error ?? null),
        isLoading: computed(() => answer.status() === 'loading'),
    };
}
