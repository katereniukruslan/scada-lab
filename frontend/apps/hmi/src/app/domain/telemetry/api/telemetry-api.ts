import { inject, Injectable } from '@angular/core';

import { map, timeout, type Observable } from 'rxjs';

import { TelemetryService } from '@scadalab/api-client/telemetry';

import type { TagSnapshot } from '../model/tag-messages';
import { toTagSnapshot } from './wire-mapping';

export const SNAPSHOT_TIMEOUT_MS = 5_000;

@Injectable({ providedIn: 'root' })
export class TelemetryApi {
    private readonly client = inject(TelemetryService);

    public getSnapshot(): Observable<TagSnapshot> {
        return this.client.getTags().pipe(timeout({ first: SNAPSHOT_TIMEOUT_MS }), map(toTagSnapshot));
    }
}
