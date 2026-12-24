import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { StationLayoutService } from '@scadalab/api/station-layout';

import type { StationLayout } from '../model/station-layout';

@Injectable()
export class StationLayoutApi {
    private readonly client = inject(StationLayoutService);

    public get(): Observable<StationLayout> {
        return this.client.getStationLayout().pipe(
            map(({ feeders, windTurbineTypes }) => {
                const types = new Map(windTurbineTypes.map((type) => [type.id, type]));

                return {
                    feeders: feeders.map(({ id, windTurbines }) => ({
                        id,
                        turbines: windTurbines.map((turbine) => {
                            const type = types.get(turbine.type);

                            if (type === undefined) throw new Error(`${turbine.id}: unknown type ${turbine.type}.`);

                            return { id: turbine.id, ratedPowerKw: type.ratedPowerKw, maxPowerKw: type.maxPowerKw };
                        }),
                    })),
                };
            }),
        );
    }
}
