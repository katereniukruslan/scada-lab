import type { TagValue } from '../../domain/telemetry';
import { overviewTurbines } from './overview-turbines';

describe('overviewTurbines', () => {
    it('picks the exact active power tag and keeps devices without one', () => {
        const power: TagValue = {
            name: 'WTG01.ActivePower',
            value: 0,
            unit: 'kW',
            source: 'WTG01',
            quality: 'Good',
            reason: 'None',
            sourceTimestamp: null,
            receivedTimestamp: null,
        };

        expect(
            overviewTurbines([
                { ...power, name: 'WTG01.ActivePowerLimit' },
                { ...power, name: 'WTG02.ActivePowerLimit' },
                power,
            ]),
        ).toEqual([
            { device: 'WTG01', power },
            { device: 'WTG02', power: null },
        ]);
    });
});
