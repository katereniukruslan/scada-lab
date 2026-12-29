import { computed, inject, type Signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';

import {
    BehaviorSubject,
    catchError,
    defer,
    filter,
    map,
    of,
    pairwise,
    race,
    repeat,
    scan,
    take,
    takeWhile,
    tap,
    timeout,
    timer,
    type Observable,
} from 'rxjs';

import { PageActivity } from '../browser';
import { isRetryable } from '../errors';
import { afterFailure, LOADING, result, type Loadable } from '../loadable';
import { CHANNEL_CONFIG } from './channel.config';
import { retryDelayMs } from './model/retry-delay';
import { ConnectionStore } from './state/connection.store';

const REFRESH_MS = 5_000;

interface RefreshedOptions<TParams, TData> {
    /** `null`: nothing is asked for, and the state stays `loading`. */
    readonly params: Signal<TParams | null>;
    readonly load: (params: TParams) => Observable<TData>;
    readonly describeError: (error: unknown) => string;
    /** Whether the answer may change later. When it cannot, only a failure is asked for again. By default it may. */
    readonly mayChange?: (params: TParams) => boolean;
    /** Says that there is something new. Without it nobody says so, and the answer is asked for every 5 s. */
    readonly refreshOn?: Observable<unknown>;
}

/**
 * When to ask again. `retry`: later and later, a server in trouble is not helped by more requests. `reconnected`: only a
 * repaired server answers differently, and with it comes a new link. `never`: another request would bring nothing new.
 */
type Next = 'refresh' | 'retry' | 'reconnected' | 'never';

interface Answer<TData> {
    readonly data: Loadable<TData>;
    readonly next: Next;
}

/**
 * A read with parameters, asked for again 5 s after every answer or on `refreshOn`, and less often while it fails. New parameters start
 * from `loading`: the answer to others is never shown instead. A hidden page does not ask, a page that is shown again
 * asks at once. Call it in an injection context.
 */
export function refreshedResource<TParams, TData>(options: RefreshedOptions<TParams, TData>): Signal<Loadable<TData>> {
    const page = inject(PageActivity);
    const { requestTimeoutMs, retry } = inject(CHANNEL_CONFIG);
    const reconnected = toObservable(inject(ConnectionStore).state).pipe(
        pairwise(),
        filter(([before, now]) => before !== 'connected' && now === 'connected'),
    );

    const news = new BehaviorSubject(0);
    options.refreshOn?.pipe(takeUntilDestroyed()).subscribe(() => {
        news.next(news.value + 1);
    });
    let known = 0; // news during a request may be too late for its answer

    const ask = (params: TParams): Observable<Answer<TData>> =>
        defer(() => {
            known = news.value;

            return options.load(params);
        }).pipe(
            timeout({ first: requestTimeoutMs }), // a server that hangs must not stop the refresh
            map((value): Answer<TData> => ({
                data: result(value),
                next: options.mayChange?.(params) === false ? 'never' : 'refresh',
            })),
            catchError((error: unknown) =>
                of<Answer<TData>>({
                    data: afterFailure<TData>(LOADING, options.describeError(error)),
                    next: isRetryable(error) ? 'retry' : 'reconnected',
                }),
            ),
        );

    const pause = (next: Next, failures: number): Observable<unknown> => {
        if (next === 'reconnected') return reconnected.pipe(take(1));
        if (page.isHidden()) return page.wakeUps.pipe(take(1));
        if (next === 'refresh') {
            const due =
                options.refreshOn === undefined ? timer(REFRESH_MS) : news.pipe(filter((count) => count > known));

            return race(due, page.wakeUps).pipe(take(1));
        }
        const limits = { firstMs: 2 * REFRESH_MS, maxMs: retry.maxMs }; // half of it is chance: never below 5 s
        const pauseMs = retryDelayMs(failures - 1, limits, Math.random());

        return race(timer(pauseMs), page.wakeUps, reconnected).pipe(take(1));
    };

    const answer = rxResource({
        params: () => options.params() ?? undefined,
        stream: ({ params }) => {
            let next: Next = 'refresh';
            let failures = 0;

            return ask(params).pipe(
                tap((last) => {
                    next = last.next;
                    failures = last.data.state === 'error' ? failures + 1 : 0;
                }),
                repeat({ delay: () => pause(next, failures) }),
                takeWhile((last) => last.next !== 'never', true),
                scan((last, now) =>
                    now.data.state === 'error' ? { ...now, data: afterFailure(last.data, now.data.error) } : now,
                ),
            );
        },
    });

    return computed(() => answer.value()?.data ?? LOADING);
}
