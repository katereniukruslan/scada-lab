import { computed, inject, signal, type Signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
    BehaviorSubject,
    catchError,
    defer,
    filter,
    map,
    NEVER,
    of,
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
import { RETRY_CONFIG, retryDelayMs } from '../retry';

const FIRST_RETRY_MS = 10_000;

interface RefreshOptions {
    readonly describeError: (error: unknown) => string;
    readonly everyMs?: number;
    readonly refreshOn?: Observable<unknown>;
}

interface WithParams<TParams, TData> extends RefreshOptions {
    readonly params: Signal<TParams | null>;
    readonly load: (params: TParams) => Observable<TData>;
    readonly mayChange?: (params: TParams) => boolean;
}

interface WithoutParams<TData> extends RefreshOptions {
    readonly params?: undefined;
    readonly load: () => Observable<TData>;
}

type Next = 'refresh' | 'retry' | 'event' | 'never';

interface Answer<TData> {
    readonly data: Loadable<TData>;
    readonly next: Next;
}

export function refreshedResource<TParams, TData>(
    options: WithParams<TParams, TData> | WithoutParams<TData>,
): Signal<Loadable<TData>> {
    return options.params === undefined ? refreshed({ ...options, params: signal(true) }) : refreshed(options);
}

function refreshed<TParams, TData>(options: WithParams<TParams, TData>): Signal<Loadable<TData>> {
    const page = inject(PageActivity);
    const { requestTimeoutMs, maxMs } = inject(RETRY_CONFIG);

    const news = new BehaviorSubject(0);
    options.refreshOn?.pipe(takeUntilDestroyed()).subscribe(() => {
        news.next(news.value + 1);
    });
    let known = 0; // news during a request may be too late for its answer
    const unseen = news.pipe(filter((count) => count > known));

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
                    next: isRetryable(error) ? 'retry' : 'event',
                }),
            ),
        );

    const pause = (next: Next, failures: number): Observable<unknown> => {
        if (next === 'event') return unseen.pipe(take(1));
        if (page.isHidden()) return page.wakeUps.pipe(take(1));
        if (next === 'refresh') {
            const due = options.everyMs === undefined ? NEVER : timer(options.everyMs);

            return race(due, unseen, page.wakeUps).pipe(take(1));
        }
        const limits = { firstMs: FIRST_RETRY_MS, maxMs };
        const pauseMs = retryDelayMs(failures - 1, limits, Math.random());

        return race(timer(pauseMs), unseen, page.wakeUps).pipe(take(1));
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
