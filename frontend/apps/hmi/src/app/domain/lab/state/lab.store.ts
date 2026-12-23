import { computed, inject } from '@angular/core';

import {
    catchError,
    EMPTY,
    finalize,
    map,
    merge,
    mergeMap,
    of,
    pipe,
    Subject,
    switchMap,
    tap,
    timer,
    type Observable,
} from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { LabApi } from '../api/lab.api';
import type { LabTurbine } from '../model/lab-turbine';

const POLL_MS = 2_000;

interface LabState {
    /** `null` until the Lab service has answered once. */
    readonly turbines: readonly LabTurbine[] | null;
    readonly available: boolean;
    readonly busy: readonly string[];
    /** The turbine whose last command failed. */
    readonly failed: string | null;
}

interface Command {
    readonly id: string;
    readonly run: () => Observable<unknown>;
}

/** Provided by the Lab screen: it asks the Lab service only while that screen is open. */
export const LabStore = signalStore(
    withState<LabState>({ turbines: null, available: true, busy: [], failed: null }),
    withProps(() => ({ _api: inject(LabApi), _refresh: new Subject<void>() })),
    withComputed(({ turbines, available }) => ({
        isLoading: computed(() => turbines() === null && available()),
    })),
    withMethods((store) => {
        const execute = rxMethod<Command>(
            pipe(
                tap(({ id }) => {
                    patchState(store, { busy: [...store.busy(), id], failed: null });
                }),
                // Commands to different turbines run side by side; the button of a busy one is disabled.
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
            _poll: rxMethod<unknown>(
                pipe(
                    switchMap(() =>
                        store._api.list().pipe(
                            map((turbines) => ({ turbines, available: true })),
                            catchError(() => of({ available: false })),
                        ),
                    ),
                    tap((state) => {
                        patchState(store, state);
                    }),
                ),
            ),
            setOffline(id: string, offline: boolean): void {
                execute({ id, run: () => store._api.setOffline(id, offline) });
            },
            setWind(id: string, speedMs: number | null): void {
                execute({ id, run: () => store._api.setWind(id, speedMs) });
            },
        };
    }),
    withHooks({
        onInit(store) {
            store._poll(merge(timer(0, POLL_MS), store._refresh));
        },
    }),
);

export type LabStore = InstanceType<typeof LabStore>;
