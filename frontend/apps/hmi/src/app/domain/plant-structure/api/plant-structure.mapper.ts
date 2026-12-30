import type { PlantStructureResponse } from '@scadalab/api/plant-structure/model';

import type { PlantStructure } from '../model/plant-structure';

export function toPlantStructure({ feeders, windTurbineTypes }: PlantStructureResponse): PlantStructure {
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
