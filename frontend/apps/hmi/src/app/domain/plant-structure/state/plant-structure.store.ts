import { inject } from '@angular/core';

import { filter, pipe, switchMap, tap } from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { ConnectionStore, injectRetrySchedule, type ChannelState } from '../../../core/channels';
import { describeDataError } from '../../../core/errors';
import { afterFailure, LOADING, result, type Loadable } from '../../../core/loadable';
import { PlantStructureApi } from '../api/plant-structure.api';
import type { PlantStructure } from '../model/plant-structure';

interface PlantStructureState {
    readonly structure: Loadable<PlantStructure>;
}

export const PlantStructureStore = signalStore(
    withState<PlantStructureState>({ structure: LOADING }),
    withProps(() => ({ _api: inject(PlantStructureApi), _connection: inject(ConnectionStore) })),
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
                                    structure: afterFailure(
                                        store.structure(),
                                        describeDataError(error, 'plantStructure'),
                                    ),
                                });
                            },
                        )
                        .pipe(
                            tap((structure) => {
                                retries.recovered();
                                patchState(store, { structure: result(structure) });
                            }),
                        ),
                ),
            ),
        );

        return {
            _load: load,
            /** The HMI may start before the SCADA, and a restarted SCADA may have another structure. */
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

export type PlantStructureStore = InstanceType<typeof PlantStructureStore>;
