import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { expectTypeOf } from 'vitest';

import { LabApi, type LabTurbine } from './lab.api';
import { provideLabApi } from './lab.provider';

describe('LabApi', () => {
    it('keeps the generated discriminator and separates wind from overrides', () => {
        type Available = Extract<LabTurbine, { state: 'reachable' }>;
        type Unavailable = Extract<LabTurbine, { state: 'unreachable' }>;
        expectTypeOf<keyof Unavailable>().toEqualTypeOf<'id' | 'state'>();
        expectTypeOf<Available['windSpeedMs']>().toEqualTypeOf<number>();
        expectTypeOf<Available['overrides']['windSpeedMs']>().toEqualTypeOf<number | null>();
    });

    it('takes 0 m/s for a wind to hold, not for "give the wind back"', () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideLabApi()],
        });

        TestBed.inject(LabApi).setWind('WTG03', 0).subscribe();

        const { request } = TestBed.inject(HttpTestingController).expectOne(({ url }) =>
            url.endsWith('/api/v1/lab/turbines/WTG03/wind'),
        );
        expect(request.method).toBe('PUT');
        expect(request.body).toEqual({ speedMs: 0 });
    });
});
