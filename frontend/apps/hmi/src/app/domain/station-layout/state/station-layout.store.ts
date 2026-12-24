import { computed, inject } from '@angular/core';

import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { describeDataError } from '../../../core/errors';
import { StationLayoutApi } from '../api/station-layout.api';
import type { StationLayout } from '../model/station-layout';

interface StationLayoutState {
    readonly layout: StationLayout | null;
    readonly error: string | null;
    readonly isLoading: boolean;
}

export const StationLayoutStore = signalStore(
    { providedIn: 'root' },
    withState<StationLayoutState>({ layout: null, error: null, isLoading: false }),
    withProps(() => ({ _api: inject(StationLayoutApi) })),
    withComputed(({ layout }) => ({
        feeders: computed(() => layout()?.feeders ?? []),
    })),
    withMethods((store) => ({
        _load: rxMethod<null>(
            pipe(
                tap(() => {
                    patchState(store, { isLoading: true });
                }),
                switchMap(() =>
                    store._api.get().pipe(
                        tap((layout) => {
                            patchState(store, { layout, error: null, isLoading: false });
                        }),
                        catchError((error: unknown) => {
                            patchState(store, { error: describeDataError(error, 'stationLayout'), isLoading: false });

                            return EMPTY;
                        }),
                    ),
                ),
            ),
        ),
    })),
    withHooks({
        onInit(store) {
            store._load(null);
        },
    }),
);

export type StationLayoutStore = InstanceType<typeof StationLayoutStore>;
