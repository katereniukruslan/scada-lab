import { computed, inject } from '@angular/core';

import { catchError, EMPTY, filter, pipe, switchMap, tap } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { ConnectionStore, injectRetrySchedule, type ChannelState } from '../../../core/channels';
import { describeDataError, isRetryable } from '../../../core/errors';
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
    withProps(() => ({ _api: inject(StationLayoutApi), _connection: inject(ConnectionStore) })),
    withComputed(({ layout }) => ({
        feeders: computed(() => layout()?.feeders ?? []),
    })),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            load();
        });

        const load: RxMethod<void> = rxMethod(
            pipe(
                tap(() => {
                    // A repeated attempt keeps the reason on screen instead of flickering.
                    patchState(store, { isLoading: store.error() === null });
                }),
                switchMap(() =>
                    store._api.get().pipe(
                        catchError((error: unknown) => {
                            patchState(store, { error: describeDataError(error, 'stationLayout'), isLoading: false });
                            if (isRetryable(error)) retries.failed();

                            return EMPTY;
                        }),
                        tap((layout) => {
                            retries.recovered();
                            patchState(store, { layout, error: null, isLoading: false });
                        }),
                    ),
                ),
            ),
        );

        return {
            _load: load,
            /** The HMI may start before the SCADA, and a restarted SCADA may have another layout. */
            _reloadOnConnection: rxMethod<ChannelState | null>(
                pipe(
                    filter((state) => state === 'connected'),
                    tap(() => {
                        retries.recovered();
                        load();
                    }),
                ),
            ),
        };
    }),
    withHooks({
        onInit(store) {
            store._load();
            store._reloadOnConnection(store._connection.state);
        },
    }),
);

export type StationLayoutStore = InstanceType<typeof StationLayoutStore>;
