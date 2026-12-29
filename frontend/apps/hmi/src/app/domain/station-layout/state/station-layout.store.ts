import { inject } from '@angular/core';

import { filter, pipe, switchMap, tap } from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { ConnectionStore, injectRetrySchedule, type ChannelState } from '../../../core/channels';
import { describeDataError } from '../../../core/errors';
import { afterFailure, LOADING, result, type Loadable } from '../../../core/loadable';
import { StationLayoutApi } from '../api/station-layout.api';
import type { StationLayout } from '../model/station-layout';

interface StationLayoutState {
    readonly layout: Loadable<StationLayout>;
}

export const StationLayoutStore = signalStore(
    { providedIn: 'root' },
    withState<StationLayoutState>({ layout: LOADING }),
    withProps(() => ({ _api: inject(StationLayoutApi), _connection: inject(ConnectionStore) })),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            load();
        });

        const load: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    retries
                        .request(
                            () => store._api.get(),
                            (error) => {
                                patchState(store, {
                                    layout: afterFailure(store.layout(), describeDataError(error, 'stationLayout')),
                                });
                            },
                        )
                        .pipe(
                            tap((layout) => {
                                retries.recovered();
                                patchState(store, { layout: result(layout) });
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
