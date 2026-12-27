import { timeTicks, trendLines, trendZones, valueScale } from './trend-chart.geometry';
import type { TrendSpan } from './trend-span';

const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 26, 10, minute));
const RANGE = { from: at(0), to: at(100) };

function span(from: number, to: number, value: number | null, more: Partial<TrendSpan> = {}): TrendSpan {
    return { from: at(from), to: at(to), min: value, max: value, state: 'reliable', ...more };
}

describe('valueScale', () => {
    it.each([
        ['round numbers around the values', 1012, 1950, 1000, 2000],
        ['values below 0', -20, 3600, -1000, 4000],
    ])('takes %s', (_name, low, high, min, max) => {
        expect(valueScale([span(0, 1, low), span(1, 2, high)])).toMatchObject({ min, max });
    });

    it('writes decimal ticks without a rounding error', () => {
        expect(valueScale([span(0, 1, 0), span(1, 2, 0.4)])?.ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    });

    it.each([0, 1500, -20])('puts a constant %d inside the scale, not on its edge', (value) => {
        const scale = valueScale([span(0, 100, value)]);

        expect(scale?.min).toBeLessThan(value);
        expect(scale?.max).toBeGreaterThan(value);
    });

    it('has no scale without a value', () => {
        expect(valueScale([span(0, 100, null, { state: 'unreliable' })])).toBeNull();
        expect(valueScale([])).toBeNull();
    });
});

describe('timeTicks', () => {
    it.each([
        ['15 minutes', 15 * 60, 5 * 60],
        ['1 hour', 3600, 10 * 60],
        ['24 hours', 24 * 3600, 6 * 3600],
        ['48 hours', 48 * 3600, 12 * 3600],
        ['30 days', 30 * 24 * 3600, 5 * 24 * 3600],
    ])('has a few round moments in %s', (_name, seconds, step) => {
        const from = new Date(Date.UTC(2026, 11, 26, 10, 3, 7));
        const ticks = timeTicks({ from, to: new Date(from.getTime() + seconds * 1000) }).map(
            (tick) => tick.getTime() / 1000,
        );

        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThanOrEqual(7);
        expect(ticks.every((tick) => tick % step === 0)).toBe(true);
    });
});

describe('trendZones', () => {
    it('is empty when reliable spans cover the range', () => {
        expect(trendZones([span(0, 40, 1), span(40, 100, 2)], RANGE)).toEqual([]);
    });

    it('marks a gap at the start, in the middle and at the end', () => {
        expect(trendZones([span(10, 40, 1), span(60, 90, 2)], RANGE)).toEqual([
            { kind: 'gap', left: 0, width: 10 },
            { kind: 'gap', left: 40, width: 20 },
            { kind: 'gap', left: 90, width: 10 },
        ]);
    });

    it('marks an untrusted state, with a value or without one', () => {
        const spans = [
            span(0, 40, null, { state: 'unreliable' }),
            span(40, 60, 5, { state: 'questionable' }),
            span(60, 100, 5),
        ];

        expect(trendZones(spans, RANGE)).toEqual([
            { kind: 'unreliable', left: 0, width: 40 },
            { kind: 'questionable', left: 40, width: 20 },
        ]);
    });

    it('is one gap without spans', () => {
        expect(trendZones([], RANGE)).toEqual([{ kind: 'gap', left: 0, width: 100 }]);
    });
});

describe('trendLines', () => {
    const scale = { min: 0, max: 100, ticks: [] };

    it('draws steps: a value holds until the next one', () => {
        const [line, ...others] = trendLines([span(0, 40, 20), span(40, 100, 70)], RANGE, scale);

        expect(line).toEqual({ state: 'reliable', edges: 'M0 80H40V30H100M0 80H40V30H100', area: '' });
        expect(others).toEqual([]);
    });

    it('fills between the lowest and the highest value of a merged span', () => {
        const lines = trendLines([span(0, 50, 20, { max: 90 })], RANGE, scale);

        expect(lines).toEqual([{ state: 'reliable', edges: 'M0 10H50M0 80H50', area: 'M0 10H50V80H0Z' }]);
    });

    it.each([
        ['a gap', [span(0, 40, 20), span(60, 100, 20)]],
        ['a missing value', [span(0, 40, 20), span(40, 60, null), span(60, 100, 20)]],
        ['another state', [span(0, 40, 20), span(40, 100, 20, { state: 'unreliable' })]],
    ])('never joins the line across %s', (_name, spans) => {
        expect(trendLines(spans, RANGE, scale)).toHaveLength(2);
    });
});
