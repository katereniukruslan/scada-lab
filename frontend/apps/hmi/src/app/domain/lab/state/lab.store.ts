import { inject } from '@angular/core';

import {
    catchError,
    concat,
    defer,
    EMPTY,
    map,
    merge,
    mergeMap,
    of,
    pipe,
    startWith,
    Subject,
    switchMap,
    take,
    tap,
    timeout,
    type Observable,
} from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { Loadable } from '../../../core/loadable';
import { busyKeys } from '../../../core/requests';
import { RETRY_CONFIG } from '../../../core/retry';
import { LabApi } from '../api/lab.api';
import type { LabTurbine } from '../model/lab-turbine';

const NO_ANSWER = 'The Lab service does not answer. Start it: dotnet run --project lab/ScadaLab.Lab';

interface LabState {
    readonly turbines: Loadable<readonly LabTurbine[]>;
    readonly failed: string | null;
}

interface Command {
    readonly id: string;
    readonly run: () => Observable<unknown>;
}

export const LabStore = signalStore(
    withState<LabState>({ turbines: Loadable.loading, failed: null }),
    withProps(() => ({
        _api: inject(LabApi),
        _refresh: new Subject<void>(),
        _refreshed: new Subject<void>(),
        _config: inject(RETRY_CONFIG),
        _busy: busyKeys(),
    })),
    withMethods((store) => {
        const askAgain = defer(() => {
            store._refresh.next();

            return EMPTY;
        });
        const freshList = merge(store._refreshed, askAgain).pipe(take(1));

        const execute = rxMethod<Command>(
            pipe(
                tap(() => {
                    patchState(store, { failed: null });
                }),

                mergeMap(({ id, run }) =>
                    concat(
                        run().pipe(
                            timeout(store._config.requestTimeoutMs),
                            catchError(() => {
                                patchState(store, { failed: id });

                                return EMPTY;
                            }),
                        ),
                        freshList,
                    ).pipe(store._busy.track(id)),
                ),
            ),
        );

        return {
            isBusy: (id: string): boolean => store._busy.has(id),
            // A command asks for a fresh list at once; switchMap drops an answer that was asked for before it.
            _load: rxMethod<unknown>(
                pipe(
                    switchMap(() =>
                        store._api.list().pipe(
                            timeout(store._config.requestTimeoutMs),
                            map((turbines) => Loadable.result(turbines)),
                            catchError(() => of(Loadable.afterFailure(store.turbines(), NO_ANSWER))),
                        ),
                    ),
                    tap((turbines) => {
                        patchState(store, { turbines });
                        store._refreshed.next();
                    }),
                ),
            ),
            refresh(): void {
                store._refresh.next();
            },
            setOffline(id: string, offline: boolean): void {
                execute({ id, run: () => store._api.setOffline(id, offline) });
            },
            setWind(id: string, speedMs: number | null): void {
                execute({ id, run: () => store._api.setWind(id, speedMs) });
            },
            setPower(id: string, percent: number | null): void {
                execute({ id, run: () => store._api.setPower(id, percent) });
            },
        };
    }),
    withHooks({
        onInit(store) {
            store._load(store._refresh.pipe(startWith(undefined)));
        },
    }),
);

export type LabStore = InstanceType<typeof LabStore>;
