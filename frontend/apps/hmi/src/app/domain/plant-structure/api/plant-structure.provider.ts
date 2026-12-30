import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { PlantStructureService } from '@scadalab/api/plant-structure';

import { PlantStructureApi } from './plant-structure.api';

export function providePlantStructureApi(): EnvironmentProviders {
    return makeEnvironmentProviders([PlantStructureService, PlantStructureApi]);
}
