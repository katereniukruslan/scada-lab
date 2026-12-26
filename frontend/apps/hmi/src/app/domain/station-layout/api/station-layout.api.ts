import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { StationLayoutService } from '@scadalab/api/station-layout';

import type { StationLayout } from '../model/station-layout';
import { toStationLayout } from './station-layout.mapper';

@Injectable()
export class StationLayoutApi {
    private readonly client = inject(StationLayoutService);

    public get(): Observable<StationLayout> {
        return this.client.getStationLayout().pipe(map(toStationLayout));
    }
}
