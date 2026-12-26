import type { StationLayoutResponse } from '@scadalab/api/station-layout/model';

import { toStationLayout } from './station-layout.mapper';

function answer(type: string): StationLayoutResponse {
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

describe('toStationLayout', () => {
    it('gives a turbine the rated and maximum power of its type', () => {
        expect(toStationLayout(answer('4.2MW'))).toEqual({
            feeders: [{ id: 'A', turbines: [{ id: 'WTG05', ratedPowerKw: 4200, maxPowerKw: 4620 }] }],
        });
    });

    it('fails on a turbine of an unknown type instead of inventing a rating', () => {
        expect(() => toStationLayout(answer('5MW'))).toThrow('WTG05: unknown type 5MW.');
    });
});
