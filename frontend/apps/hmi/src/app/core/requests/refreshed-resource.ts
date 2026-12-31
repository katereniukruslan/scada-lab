import { computed, inject, signal, type Signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
    BehaviorSubject,
    catchError,
    defer,
    EMPTY,
    filter,
    map,
    NEVER,
    of,
    race,
    repeat,
    scan,
    take,
    tap,
    timeout,
    timer,
    type Observable,
} from 'rxjs';

import { PageActivity } from '../browser';
import { isRetryable } from '../errors';
import { Loadable } from '../loadable';
import { RETRY_CONFIG } from '../retry';
import { nextRequest, type NextRequest, type Outcome } from './next-request';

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

interface Answer<TData> {
    readonly data: Loadable<TData>;
    readonly outcome: Outcome;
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
                outcome: options.mayChange?.(params) === false ? 'final' : 'changing',
            })),
            catchError((error: unknown) =>
                of<Answer<TData>>({
                    data: Loadable.afterFailure<TData>(Loadable.loading, options.describeError(error)),
                    outcome: isRetryable(error) ? 'failed' : 'refused',
                }),
            ),
        );

    const start = (next: NextRequest): Observable<unknown> => {
        switch (next.when) {
            case 'never':
                return EMPTY;
            case 'event':
                return unseen.pipe(take(1));
            case 'shown':
                return page.wakeUps.pipe(take(1));
            case 'later':
                return race(next.afterMs === null ? NEVER : timer(next.afterMs), unseen, page.wakeUps).pipe(take(1));
        }
    };

    const answer = rxResource({
        params: () => options.params() ?? undefined,
        stream: ({ params }) => {
            let outcome: Outcome = 'changing';
            let failures = 0;

            const next = () =>
                nextRequest(outcome, {
                    failures,
                    isHidden: page.isHidden(),
                    everyMs: options.everyMs ?? null,
                    limits: { firstMs: FIRST_RETRY_MS, maxMs },
                    random: Math.random(),
                });

            return ask(params).pipe(
                tap((last) => {
                    outcome = last.outcome;
                    failures = last.data.state === 'error' ? failures + 1 : 0;
                }),
                repeat({ delay: () => start(next()) }),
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
