import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { map, timeout, type Observable } from 'rxjs';

import type { LabTurbine } from '../model/lab-turbine';
import { parseLabTurbines } from './lab.schema';

const TURBINES = '/api/v1/lab/turbines';
const TIMEOUT_MS = 5_000;

/** The Lab service, a process outside the SCADA (ADR-0035). */
@Injectable({ providedIn: 'root' })
export class LabApi {
    private readonly http = inject(HttpClient);

    public list(): Observable<readonly LabTurbine[]> {
        return this.http.get<unknown>(TURBINES).pipe(timeout({ first: TIMEOUT_MS }), map(parseLabTurbines));
    }

    public setOffline(id: string, offline: boolean): Observable<unknown> {
        const url = `${TURBINES}/${encodeURIComponent(id)}/offline`;

        return (offline ? this.http.put(url, null) : this.http.delete(url)).pipe(timeout({ first: TIMEOUT_MS }));
    }

    /** Holds the wind at a speed, or gives it back to the wind model for `null`. */
    public setWind(id: string, speedMs: number | null): Observable<unknown> {
        const url = `${TURBINES}/${encodeURIComponent(id)}/wind`;

        return (speedMs === null ? this.http.delete(url) : this.http.put(url, { speedMs })).pipe(
            timeout({ first: TIMEOUT_MS }),
        );
    }
}
