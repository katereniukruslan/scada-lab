import { tagsByName, TagValue, type DataQuality, type QualityReason } from '../../../domain/telemetry';
import { FARM_TURBINES } from './farm.scheme';
import { farmOutput, turbineView, turbineViews } from './turbine-view';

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

describe('turbineView', () => {
    it.each([
        ['half of the scale', 2000, 0.5],
        ['a storm stop: a real 0', 0, 0],
        ['above the scale: the bar stays full', 5000, 1],
        ['own consumption: the bar stays empty', -20, 0],
    ])('%s', (_case, value, load) => {
        expect(turbineView(WTG01, power(value))).toMatchObject({ state: 'reliable', powerKw: value, load });
    });

    it('a lost turbine keeps its last value but shows no load', () => {
        expect(turbineView(WTG01, power(1800, 'Bad', 'DeviceUnreachable'))).toMatchObject({
            state: 'unreliable',
            powerKw: 1800,
            load: null,
            reason: 'DeviceUnreachable',
        });
    });

    it('a frozen turbine is questionable, its load is still shown', () => {
        expect(turbineView(WTG01, power(2000, 'Uncertain', 'DeviceStale'))).toMatchObject({
            state: 'questionable',
            load: 0.5,
        });
    });

    it('a turbine without a tag or without a value never becomes 0', () => {
        expect(turbineView(WTG01, undefined)).toMatchObject({ state: 'no-tag', powerKw: null, load: null });
        expect(turbineView(WTG01, power(null, 'Bad', 'NoDataYet'))).toMatchObject({ powerKw: null, load: null });
    });
});

describe('farmOutput', () => {
    it('sums the reliable turbines only and says how many they are', () => {
        const views = [turbineView(WTG01, power(1000)), turbineView(WTG01, power(1800, 'Bad', 'CommFailure'))];

        expect(farmOutput(views)).toEqual({ powerKw: 1000, reliable: 1, total: 2, ratedKw: 7200 });
    });

    it('has no sum when nothing is reliable', () => {
        expect(farmOutput([turbineView(WTG01, undefined)]).powerKw).toBeNull();
    });
});

describe('FARM_TURBINES', () => {
    it('is the demo farm of 31.2 MW, each turbine once and bound to its own tag', () => {
        const views = turbineViews(FARM_TURBINES, tagsByName([power(1800)]));

        expect(farmOutput(views)).toEqual({ powerKw: 1800, reliable: 1, total: 8, ratedKw: 31_200 });
        expect(new Set(views.map((view) => view.turbine.id)).size).toBe(8);
    });
});
