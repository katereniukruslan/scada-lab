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
    type Observable,
} from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { LabApi } from '../api/lab.api';
import type { LabTurbine } from '../model/lab-turbine';

interface LabState {
    readonly turbines: readonly LabTurbine[] | null;
    readonly available: boolean;
    readonly isLoading: boolean;
    readonly busy: readonly string[];
    readonly failed: string | null;
}

interface Command {
    readonly id: string;
    readonly run: () => Observable<unknown>;
}

export const LabStore = signalStore(
    withState<LabState>({ turbines: null, available: true, isLoading: false, busy: [], failed: null }),
    withProps(() => ({ _api: inject(LabApi), _refresh: new Subject<void>() })),
    withMethods((store) => {
        const execute = rxMethod<Command>(
            pipe(
                tap(({ id }) => {
                    patchState(store, { busy: [...store.busy(), id], failed: null });
                }),

                mergeMap(({ id, run }) =>
                    run().pipe(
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
                    tap(() => {
                        patchState(store, { isLoading: true });
                    }),
                    switchMap(() =>
                        store._api.list().pipe(
                            map((turbines) => ({ turbines, available: true })),
                            catchError(() => of({ available: false })),
                        ),
                    ),
                    tap((state) => {
                        patchState(store, { ...state, isLoading: false });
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
