import { computed, inject, type Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { catchError, defer, map, of, race, repeat, scan, take, takeWhile, timeout, timer, type Observable } from 'rxjs';

import { PageActivity } from '../browser';
import { isRetryable } from '../errors';
import { afterFailure, LOADING, result, type Loadable } from '../loadable';
import { CHANNEL_CONFIG } from './channel.config';

const REFRESH_MS = 5_000;

interface RefreshedOptions<TParams, TData> {
    /** `null`: nothing is asked for, and the state stays `loading`. */
    readonly params: Signal<TParams | null>;
    readonly load: (params: TParams) => Observable<TData>;
    readonly describeError: (error: unknown) => string;
    /** Whether the answer may change later. When it cannot, only a failure is asked for again. By default it may. */
    readonly mayChange?: (params: TParams) => boolean;
}

interface Answer<TData> {
    readonly data: Loadable<TData>;
    /** Another request would bring nothing new. */
    readonly isFinal: boolean;
}

/**
 * A read with parameters, asked for again 5 s after every answer or failure. New parameters start from `loading`: the
 * answer to others is never shown instead. A hidden page does not ask, a page that is
 * shown again asks at once. Call it in an injection context.
 */
export function refreshedResource<TParams, TData>(options: RefreshedOptions<TParams, TData>): Signal<Loadable<TData>> {
    const page = inject(PageActivity);
    const { requestTimeoutMs } = inject(CHANNEL_CONFIG);

    const ask = (params: TParams): Observable<Answer<TData>> =>
        defer(() => options.load(params)).pipe(
            timeout(requestTimeoutMs), // a server that hangs must not stop the refresh
            map((value): Answer<TData> => ({ data: result(value), isFinal: options.mayChange?.(params) === false })),
            catchError((error: unknown) =>
                of({ data: afterFailure<TData>(LOADING, options.describeError(error)), isFinal: !isRetryable(error) }),
            ),
        );

    const pause = (): Observable<unknown> =>
        (page.isHidden() ? page.wakeUps : race(timer(REFRESH_MS), page.wakeUps)).pipe(take(1));

    const answer = rxResource({
        params: () => options.params() ?? undefined,
        stream: ({ params }) =>
            ask(params).pipe(
                repeat({ delay: pause }),
                takeWhile(({ isFinal }) => !isFinal, true),
                scan((last, next) =>
                    next.data.state === 'error' ? { ...next, data: afterFailure(last.data, next.data.error) } : next,
                ),
            ),
    });

    return computed(() => answer.value()?.data ?? LOADING);
}
