import type { StationLayoutResponse } from '@scadalab/api/station-layout/model';

import type { StationLayout } from '../model/station-layout';

export function toStationLayout({ feeders, windTurbineTypes }: StationLayoutResponse): StationLayout {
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
}
