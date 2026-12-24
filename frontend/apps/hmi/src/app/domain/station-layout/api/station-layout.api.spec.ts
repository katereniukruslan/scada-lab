import { TestBed } from '@angular/core/testing';

import { firstValueFrom, of } from 'rxjs';

import { StationLayoutService } from '@scadalab/api/station-layout';

import { StationLayoutApi } from './station-layout.api';

function answer(type: string) {
    return {
        name: 'Demo wind farm',
        substation: { id: 'SUB1', voltageLevels: [], powerTransformers: [] },
        windTurbineTypes: [
            { id: '3.6MW', ratedPowerKw: 3600, maxPowerKw: 3960, cutInWindSpeedMs: 3, cutOutWindSpeedMs: 25 },
            { id: '4.2MW', ratedPowerKw: 4200, maxPowerKw: 4620, cutInWindSpeedMs: 3, cutOutWindSpeedMs: 25 },
        ],
        feeders: [{ id: 'A', busbarSection: 'BB1', windTurbines: [{ id: 'WTG05', type }] }],
    };
}

function get(response: ReturnType<typeof answer>) {
    TestBed.configureTestingModule({
        providers: [
            StationLayoutApi,
            { provide: StationLayoutService, useValue: { getStationLayout: () => of(response) } },
        ],
    });

    return firstValueFrom(TestBed.inject(StationLayoutApi).get());
}

describe('StationLayoutApi', () => {
    it('gives a turbine the rated power of its type', async () => {
        expect(await get(answer('4.2MW'))).toEqual({
            feeders: [{ id: 'A', turbines: [{ id: 'WTG05', ratedPowerKw: 4200, maxPowerKw: 4620 }] }],
        });
    });

    it('fails on a turbine of an unknown type instead of inventing a rating', async () => {
        await expect(get(answer('5MW'))).rejects.toThrow('WTG05: unknown type 5MW.');
    });
});
