import { Injectable, inject } from '@angular/core';
import { TelemetryService } from '@scadalab/api-client/telemetry';
import type { TagSnapshot } from '@scadalab/domain/telemetry';
import { type Observable, map } from 'rxjs';
import { toTagSnapshot } from './wire-mapping';

@Injectable({ providedIn: 'root' })
export class TelemetryApi {
  private readonly client = inject(TelemetryService);

  public getSnapshot(): Observable<TagSnapshot> {
    return this.client.getTags().pipe(map(toTagSnapshot));
  }
}
