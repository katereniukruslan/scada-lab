import { inject } from '@angular/core';

import { signalStore, withProps } from '@ngrx/signals';

import { CONNECTION_RESTORED } from '../../../core/channels';
import { describeDataError } from '../../../core/errors';
import { refreshedResource } from '../../../core/requests';
import { PlantStructureApi } from '../api/plant-structure.api';

export const PlantStructureStore = signalStore(
    withProps(() => {
        const api = inject(PlantStructureApi);

        return {
            structure: refreshedResource({
                load: () => api.get(),
                describeError: (error) => describeDataError(error, 'plantStructure'),
                refreshOn: inject(CONNECTION_RESTORED),
            }),
        };
    }),
);

export type PlantStructureStore = InstanceType<typeof PlantStructureStore>;
