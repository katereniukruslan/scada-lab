import { tagsByName, TagValue, type DataQuality, type QualityReason } from '../../../domain/telemetry';
import { farmStatuses } from './farm-statuses';
import { FARM_TURBINES } from './farm.scheme';
import { farmOutput, turbineViews } from './turbine-view';

const WTG01 = { id: 'WTG01', ratedKw: 3600, maxKw: 3760 };

const AT = new Date('2026-12-30T10:00:00Z');

function power(value: number | null, quality: DataQuality = 'Good', reason: QualityReason = 'None'): TagValue {
    return TagValue.of({
        name: 'WTG01.ActivePower',
        value,
        unit: 'kW',
        source: 'TurbineGateway',
        quality,
        reason,
        sourceTimestamp: value === null ? null : AT,
        receivedTimestamp: value === null ? null : AT,
    });
}

function status(tag?: TagValue) {
    const views = turbineViews([WTG01], tagsByName(tag === undefined ? [] : [tag]));

    return farmStatuses(views, 'result').nodes.get(WTG01.id);
}

describe('turbineViews', () => {
    it('keeps the original reading and independent limits even if a power tag is missing', () => {
        const tag = power(1800);
        const views = turbineViews(FARM_TURBINES, tagsByName([tag]));

        expect(views[0]?.power).toBe(tag);
        expect(views[1]?.power).toBeNull();
        expect(views[1]?.zones.length).toBeGreaterThan(0);
    });

    it.each([
        ['half of the scale', 2000, 0.5],
        ['a storm stop: a real 0', 0, 0],
        ['above the scale: the bar stays full', 5000, 1],
        ['own consumption: the bar stays empty', -20, 0],
    ])('%s', (_case, value, load) => {
        expect(status(power(value))).toMatchObject({ condition: 'normal', level: load });
    });

    it('a lost turbine keeps its last value but shows no load', () => {
        expect(status(power(1800, 'Bad', 'DeviceUnreachable'))).toMatchObject({
            condition: 'critical',
            label: 'WTG01, 1,800 kW, The gateway has no communication with the device',
            level: null,
        });
    });

    it('a frozen turbine is questionable, its load is still shown', () => {
        expect(status(power(2000, 'Uncertain', 'DeviceStale'))).toMatchObject({
            condition: 'warning',
            label: 'WTG01, 2,000 kW, Device heartbeat frozen',
            level: 0.5,
        });
    });

    it('a turbine without a tag or without a value never becomes 0', () => {
        expect(status()).toMatchObject({ condition: 'unknown', label: 'WTG01, No tag', level: null });
        expect(status(power(null, 'Bad', 'NoDataYet'))).toMatchObject({
            condition: 'critical',
            label: 'WTG01, No data, Not polled yet',
            level: null,
        });
    });
});

describe('farmOutput', () => {
    it('sums the reliable turbines only and says how many they are', () => {
        const tags = tagsByName([
            power(1000),
            { ...power(1800, 'Bad', 'CommFailure'), name: 'WTG02.ActivePower' },
            { ...power(2000, 'Uncertain', 'DeviceStale'), name: 'WTG03.ActivePower' },
        ]);
        expect(farmOutput(turbineViews(FARM_TURBINES, tags))).toEqual({
            powerKw: 1000,
            reliable: 1,
            total: 8,
            ratedKw: 31_200,
        });
    });

    it('has no sum when nothing is reliable', () => {
        const tags = tagsByName([power(1800, 'Bad', 'CommFailure')]);
        expect(farmOutput(turbineViews([WTG01], tags)).powerKw).toBeNull();
    });

    it('counts a Good zero as a measurement', () => {
        const views = turbineViews([WTG01], tagsByName([power(0)]));
        expect(farmOutput(views)).toMatchObject({ powerKw: 0, reliable: 1 });
    });
});

describe('FARM_TURBINES', () => {
    it('is the demo farm of 31.2 MW, each turbine once and bound to its own tag', () => {
        const views = turbineViews(FARM_TURBINES, tagsByName([power(1800)]));

        expect(farmOutput(views)).toEqual({ powerKw: 1800, reliable: 1, total: 8, ratedKw: 31_200 });
        expect(new Set(views.map((view) => view.turbine.id)).size).toBe(8);
    });
});
