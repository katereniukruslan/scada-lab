import { inject, Injectable } from '@angular/core';

import type { Observable } from 'rxjs';

import { LabService } from '@scadalab/api/lab';
import type { LabTurbine as LabTurbineDto } from '@scadalab/api/lab/model';

export type LabTurbine = Readonly<LabTurbineDto>;

@Injectable()
export class LabApi {
    private readonly client = inject(LabService);

    public list(): Observable<readonly LabTurbine[]> {
        return this.client.getTurbines();
    }

    public setOffline(id: string, offline: boolean): Observable<unknown> {
        return offline ? this.client.disconnectTurbine(id) : this.client.connectTurbine(id);
    }

    public setWind(id: string, speedMs: number | null): Observable<unknown> {
        return speedMs === null ? this.client.releaseWind(id) : this.client.holdWind(id, { speedMs });
    }

    public setPower(id: string, percent: number | null): Observable<unknown> {
        return percent === null ? this.client.restorePower(id) : this.client.changePower(id, { percent });
    }
}
