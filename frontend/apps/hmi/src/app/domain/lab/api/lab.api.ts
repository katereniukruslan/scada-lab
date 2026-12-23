import { inject, Injectable } from '@angular/core';

import { timeout, type Observable } from 'rxjs';

import { LabService } from '@scadalab/api/lab';

import type { LabTurbine } from '../model/lab-turbine';

const TIMEOUT_MS = 5_000;

/** The Lab service, a process outside the SCADA (ADR-0035). */
@Injectable()
export class LabApi {
    private readonly client = inject(LabService);

    public list(): Observable<readonly LabTurbine[]> {
        return this.client.getTurbines().pipe(timeout({ first: TIMEOUT_MS }));
    }

    public setOffline(id: string, offline: boolean): Observable<unknown> {
        const command = offline ? this.client.disconnectTurbine(id) : this.client.connectTurbine(id);

        return command.pipe(timeout({ first: TIMEOUT_MS }));
    }

    /** Holds the wind at a speed, or gives it back to the wind model for `null`. */
    public setWind(id: string, speedMs: number | null): Observable<unknown> {
        const command = speedMs === null ? this.client.releaseWind(id) : this.client.holdWind(id, { speedMs });

        return command.pipe(timeout({ first: TIMEOUT_MS }));
    }
}
