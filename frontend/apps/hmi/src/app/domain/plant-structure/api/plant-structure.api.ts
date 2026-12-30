import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { PlantStructureService } from '@scadalab/api/plant-structure';

import type { PlantStructure } from '../model/plant-structure';
import { toPlantStructure } from './plant-structure.mapper';

@Injectable()
export class PlantStructureApi {
    private readonly client = inject(PlantStructureService);

    public get(): Observable<PlantStructure> {
        return this.client.getPlantStructure().pipe(map(toPlantStructure));
    }
}
