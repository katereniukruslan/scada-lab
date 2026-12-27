import { TREND_CHART_TEXTS } from './trend-chart.texts';

describe('duration', () => {
    it.each([
        [400, 'under 1 s'],
        [1_000, '1 s'],
        [59_400, '59 s'],
        [59_600, '1 min'],
        [95_000, '1 min 35 s'],
        [3_600_000, '1 h'],
        [3_900_000, '1 h 5 min'],
        [172_800_000, '48 h'],
    ])('writes %d ms as %s', (ms, text) => {
        expect(TREND_CHART_TEXTS.duration(ms)).toBe(text);
    });
});
