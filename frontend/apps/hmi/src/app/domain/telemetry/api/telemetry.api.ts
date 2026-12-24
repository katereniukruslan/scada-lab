import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { TelemetryService } from '@scadalab/api/telemetry';

import type { TagSnapshot } from '../model/tag';
import { toTagSnapshot } from './telemetry.mapper';

@Injectable()
export class TelemetryApi {
    private readonly client = inject(TelemetryService);

    public getSnapshot(): Observable<TagSnapshot> {
        return this.client.getTags().pipe(map(toTagSnapshot));
    }
}
