import { tagValue, type DataQuality, type TagValue } from '../../domain/telemetry';
import { overPowerLevel, powerZones } from './power-zones';

const AT = new Date('2026-12-30T10:00:00Z');

function tags(values: Record<string, number>, quality: DataQuality = 'Good'): ReadonlyMap<string, TagValue> {
    return new Map(
        Object.entries(values).map(([parameter, value]) => {
            const name = `WTG01.${parameter}`;

            return [
                name,
                tagValue({
                    name,
                    value,
                    unit: 'kW',
                    source: 'TurbineGateway',
                    quality,
                    reason: quality === 'Good' ? 'None' : 'CommFailure',
                    sourceTimestamp: AT,
                    receivedTimestamp: AT,
                }),
            ];
        }),
    );
}

const WTG01 = { id: 'WTG01', ratedKw: 3600, maxKw: 3960 };
const above = (warning: boolean, critical: boolean) => [
    { kind: 'warning', from: 3600, to: 3960, active: warning },
    { kind: 'critical', from: 3960, to: 4500, active: critical },
];

describe('powerZones', () => {
    it('is normal from the minimum to the expected power, both from the server', () => {
        expect(powerZones(tags({ ExpectedPower: 3600, ExpectedPowerMin: 3060 }), WTG01)).toEqual([
            { kind: 'below', from: 0, to: 3060 },
            { kind: 'normal', from: 3060, to: 3600 },
            ...above(false, false),
        ]);
    });

    it('has only the zones above rated without wind, with an unreliable one, or when nothing was calculated', () => {
        expect(powerZones(tags({ ExpectedPower: 0, ExpectedPowerMin: 0 }), WTG01)).toEqual(above(false, false));
        expect(powerZones(tags({ ExpectedPower: 3600, ExpectedPowerMin: 3060 }, 'Bad'), WTG01)).toEqual(
            above(false, false),
        );
        expect(powerZones(new Map(), WTG01)).toEqual(above(false, false));
    });

    it.each([0, -20])('has no zones at %s kW: the turbine does not work', (power) => {
        const values = { ActivePower: power, ExpectedPower: 3600, ExpectedPowerMin: 3060 };

        expect(powerZones(tags(values), WTG01)).toEqual([]);
    });

    it('has all zones as soon as there is some power', () => {
        const values = { ActivePower: 1, ExpectedPower: 3600, ExpectedPowerMin: 3060 };

        expect(powerZones(tags(values), WTG01)).toHaveLength(4);
    });

    it('does not call a turbine stopped by an unreliable 0', () => {
        expect(powerZones(tags({ ActivePower: 0 }, 'Bad'), WTG01)).toEqual(above(false, false));
    });

    it('lights the zones up to the level of the server: critical does not replace warning', () => {
        expect(powerZones(tags({ OverPower: 1 }), WTG01)).toEqual(above(true, false));
        expect(powerZones(tags({ OverPower: 2 }), WTG01)).toEqual(above(true, true));
    });
});

describe('overPowerLevel', () => {
    it.each([
        [0, null],
        [1, 'warning'],
        [2, 'critical'],
    ])('reads %s as %s', (value, level) => {
        expect(overPowerLevel(tags({ OverPower: value }), 'WTG01')).toBe(level);
    });

    it('does not repeat a level that is no longer reliable', () => {
        expect(overPowerLevel(tags({ OverPower: 2 }, 'Bad'), 'WTG01')).toBeNull();
    });
});
