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
import { Loadable } from '../loadable';
import { CHANNEL_CONFIG } from './channel.config';
import { retryDelayMs } from './model/retry-delay';
import { ConnectionStore } from './state/connection.store';

const REFRESH_MS = 5_000;

interface RefreshedOptions<TParams, TData> {
    readonly params: Signal<TParams | null>;
    readonly load: (params: TParams) => Observable<TData>;
    readonly describeError: (error: unknown) => string;
    readonly mayChange?: (params: TParams) => boolean;
    readonly refreshOn?: Observable<unknown>;
}

type Next = 'refresh' | 'retry' | 'reconnected' | 'never';

interface Answer<TData> {
    readonly data: Loadable<TData>;
    readonly next: Next;
}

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
            timeout({ first: requestTimeoutMs }),
            map((value): Answer<TData> => ({
                data: Loadable.result(value),
                next: options.mayChange?.(params) === false ? 'never' : 'refresh',
            })),
            catchError((error: unknown) =>
                of<Answer<TData>>({
                    data: Loadable.afterFailure<TData>(Loadable.loading, options.describeError(error)),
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
        const limits = { firstMs: 2 * REFRESH_MS, maxMs: retry.maxMs };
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
                    now.data.state === 'error'
                        ? { ...now, data: Loadable.afterFailure(last.data, now.data.error) }
                        : now,
                ),
            );
        },
    });

    return computed(() => answer.value()?.data ?? Loadable.loading);
}
