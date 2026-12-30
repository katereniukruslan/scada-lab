import { inject } from '@angular/core';

import {
    catchError,
    EMPTY,
    finalize,
    map,
    mergeMap,
    of,
    pipe,
    startWith,
    Subject,
    switchMap,
    tap,
    timeout,
    type Observable,
} from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { CHANNEL_CONFIG } from '../../../core/channels';
import { afterFailure, LOADING, result, type Loadable } from '../../../core/loadable';
import { LabApi } from '../api/lab.api';
import type { LabTurbine } from '../model/lab-turbine';

const NO_ANSWER = 'The Lab service does not answer. Start it: dotnet run --project lab/ScadaLab.Lab';

interface LabState {
    readonly turbines: Loadable<readonly LabTurbine[]>;
    readonly busy: readonly string[];
    readonly failed: string | null;
}

interface Command {
    readonly id: string;
    readonly run: () => Observable<unknown>;
}

export const LabStore = signalStore(
    withState<LabState>({ turbines: LOADING, busy: [], failed: null }),
    withProps(() => ({ _api: inject(LabApi), _refresh: new Subject<void>(), _config: inject(CHANNEL_CONFIG) })),
    withMethods((store) => {
        const execute = rxMethod<Command>(
            pipe(
                tap(({ id }) => {
                    patchState(store, { busy: [...store.busy(), id], failed: null });
                }),

                mergeMap(({ id, run }) =>
                    run().pipe(
                        timeout(store._config.requestTimeoutMs),
                        catchError(() => {
                            patchState(store, { failed: id });

                            return EMPTY;
                        }),
                        finalize(() => {
                            patchState(store, { busy: store.busy().filter((busy) => busy !== id) });
                            store._refresh.next();
                        }),
                    ),
                ),
            ),
        );

        return {
            // A command asks for a fresh list at once; switchMap drops an answer that was asked for before it.
            _load: rxMethod<unknown>(
                pipe(
                    switchMap(() =>
                        store._api.list().pipe(
                            timeout(store._config.requestTimeoutMs),
                            map((turbines) => result(turbines)),
                            catchError(() => of(afterFailure(store.turbines(), NO_ANSWER))),
                        ),
                    ),
                    tap((turbines) => {
                        patchState(store, { turbines });
                    }),
                ),
            ),
            /** The Lab service and the simulators start and stop outside the HMI, and nothing tells it. */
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
