import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { LabApi } from './lab.api';
import { provideLabApi } from './lab.provider';

describe('LabApi', () => {
    it.each([
        ['disconnects', (api: LabApi) => api.setOffline('WTG03', true), 'PUT', 'offline', null],
        ['connects', (api: LabApi) => api.setOffline('WTG03', false), 'DELETE', 'offline', null],
        ['holds the wind', (api: LabApi) => api.setWind('WTG03', 0), 'PUT', 'wind', { speedMs: 0 }],
        ['gives the wind back', (api: LabApi) => api.setWind('WTG03', null), 'DELETE', 'wind', null],
        ['changes the power', (api: LabApi) => api.setPower('WTG03', 0), 'PUT', 'power', { percent: 0 }],
        ['restores the power', (api: LabApi) => api.setPower('WTG03', null), 'DELETE', 'power', null],
    ])('%s with the right command', (_name, send, method, resource, body) => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideLabApi()],
        });

        send(TestBed.inject(LabApi)).subscribe();

        const { request } = TestBed.inject(HttpTestingController).expectOne(({ url }) =>
            url.endsWith(`/api/v1/lab/turbines/WTG03/${resource}`),
        );
        expect(request.method).toBe(method);
        expect(request.body).toEqual(body);
    });
});
