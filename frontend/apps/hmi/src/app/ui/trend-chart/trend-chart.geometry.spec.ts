import type { TimeFormat } from '../time-format/time-format';
import { HOUR_AHEAD_FIXTURE, UTC_FIXTURE } from '../time-format/time-format.fixture';
import {
    durations,
    segmentIndexAt,
    timeLabels,
    timeTicks,
    trendColumns,
    trendSegments,
    trendZones,
    valueScale,
} from './trend-chart.geometry';
import type { TrendSpan } from './trend-span';

const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 26, 10, minute));
const RANGE = { from: at(0), to: at(100) };

function span(
    from: number,
    to: number,
    value: number | null,
    more: { state?: TrendSpan['state']; max?: number; mean?: number } = {},
): TrendSpan {
    const interval = { from: at(from), to: at(to), state: more.state ?? 'reliable' };

    return value === null
        ? { ...interval, min: null, max: null, mean: null }
        : { ...interval, min: value, max: more.max ?? value, mean: more.mean ?? value };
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
        const ticks = timeTicks({ from, to: new Date(from.getTime() + seconds * 1000) }, 0).map(
            (tick) => tick.getTime() / 1000,
        );

        expect(ticks.length).toBeGreaterThan(1);
        expect(ticks.length).toBeLessThanOrEqual(7);
        expect(ticks.every((tick) => tick % step === 0)).toBe(true);
    });
});

describe('timeTicks away from UTC', () => {
    it('is round on that clock: midnight an hour ahead is 23:00 UTC', () => {
        const from = new Date(Date.UTC(2026, 11, 26, 20, 30));
        const ticks = timeTicks({ from, to: new Date(from.getTime() + 24 * 3_600_000) }, 3_600_000);

        expect(ticks[0]?.toISOString()).toBe('2026-12-26T23:00:00.000Z');
    });
});

describe('trendZones', () => {
    const zones = (spans: readonly TrendSpan[]) => trendZones(trendSegments(spans, RANGE), RANGE);

    it('is empty when reliable spans cover the range', () => {
        expect(zones([span(0, 40, 1), span(40, 100, 2)])).toEqual([]);
    });

    it('marks a gap at the start, in the middle and at the end', () => {
        expect(zones([span(10, 40, 1), span(60, 90, 2)])).toEqual([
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

        expect(zones(spans)).toEqual([
            { kind: 'unreliable', left: 0, width: 40 },
            { kind: 'questionable', left: 40, width: 20 },
        ]);
    });

    it('is one gap without spans', () => {
        expect(zones([])).toEqual([{ kind: 'gap', left: 0, width: 100 }]);
    });
});

describe('segments', () => {
    const segments = trendSegments([span(10, 40, 1), span(60, 100, 2, { state: 'unreliable' })], RANGE);

    it.each([
        ['inside a span', 20, 1],
        ['in a gap', 50, 2],
        ['where one ends and the next begins', 40, 2],
        ['at the right edge', 100, 3],
        ['before the range, after it moved on', -5, 0],
    ])('finds the one %s', (_name, minute, index) => {
        expect(segmentIndexAt(segments, at(minute))).toBe(index);
    });

    it('adds up how long each kind lasted', () => {
        const minute = 60_000;

        expect(Object.fromEntries(durations(segments))).toEqual({
            gap: 30 * minute,
            reliable: 30 * minute,
            unreliable: 40 * minute,
        });
    });
});

describe('timeLabels', () => {
    const hour = (value: number): Date => new Date(Date.UTC(2026, 11, 26, value));
    const texts = (timeFormat: TimeFormat) =>
        timeLabels({ from: hour(18), to: hour(30) }, timeFormat).map(({ text }) => text);

    it('names the day at midnight and the hours around it', () => {
        expect(texts(UTC_FIXTURE)).toEqual(['18:00', '20:00', '22:00', '27 Dec', '02:00', '04:00', '06:00']);
    });

    it('goes by the clock it is given', () => {
        expect(texts(HOUR_AHEAD_FIXTURE)).toEqual(['20:00', '22:00', '27 Dec', '02:00', '04:00', '06:00']);
    });
});

describe('trendColumns', () => {
    const columns = (...spans: readonly TrendSpan[]) =>
        trendColumns(trendSegments(spans, RANGE), ['reliable', 'unreliable']);

    it('holds a value until the next one, and the last one to the end', () => {
        const { times, lines } = columns(span(0, 40, 20), span(40, 100, 70));

        expect(times).toEqual([0, 20, 40, 70, 100].map((minute) => at(minute).getTime()));
        expect(lines[0]).toEqual([20, 20, 70, 70, 70]);
    });

    it('has the highest, the lowest and the mean value of a merged span', () => {
        expect(columns(span(0, 100, 20, { max: 90, mean: 30 })).lines.slice(0, 3)).toEqual([
            [90, 90, 90],
            [20, 20, 20],
            [30, 30, 30],
        ]);
    });

    it.each([
        ['a gap', [span(0, 40, 20), span(60, 100, 20)]],
        ['a missing value', [span(0, 40, 20), span(40, 60, null), span(60, 100, 20)]],
        ['another state', [span(0, 40, 20), span(40, 60, 20, { state: 'unreliable' }), span(60, 100, 20)]],
    ])('breaks the line at %s', (_name, spans) => {
        expect(columns(...spans).lines[0]).toEqual([20, 20, 20, null, 20, 20, 20]);
    });

    it('gives another state a line of its own', () => {
        const { lines } = columns(span(0, 40, 20), span(40, 100, 30, { state: 'unreliable' }));

        expect([lines[0], lines[3]]).toEqual([
            [20, 20, 20, null, null],
            [null, null, 30, 30, 30],
        ]);
    });

    it('is empty without spans, not zero', () => {
        expect(
            columns()
                .lines.flat()
                .every((value) => value === null),
        ).toBe(true);
    });
});
