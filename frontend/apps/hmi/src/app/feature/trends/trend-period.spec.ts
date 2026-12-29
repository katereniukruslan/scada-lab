import { fitPeriod, scalePeriod, shiftPeriod, stepPeriod, trendPeriodOf } from './trend-period';

const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 26, 10, minute));
const NOW = at(60);

describe('trendPeriodOf', () => {
    it('takes two moments of the address', () => {
        expect(trendPeriodOf('1h', at(10).toISOString(), at(20).toISOString())).toEqual({
            kind: 'fixed',
            from: at(10),
            to: at(20),
        });
    });

    it.each([
        ['none', null, null],
        ['only one', at(10).toISOString(), null],
        ['the wrong order', at(20).toISOString(), at(10).toISOString()],
        ['something else', 'yesterday', 'today'],
    ])('goes until now with %s', (_name, from, to) => {
        expect(trendPeriodOf('15m', from, to)).toEqual({ kind: 'last', lengthMs: 15 * 60_000 });
    });
});

describe('fitPeriod', () => {
    it('widens a period too short to show around its middle', () => {
        const { from, to } = fitPeriod({ from: at(10), to: new Date(at(10).getTime() + 2_000) }, NOW);

        expect([from, to].map((time) => time.getTime() - at(10).getTime())).toEqual([-4_000, 6_000]);
    });

    it('is never longer than the history', () => {
        const { from, to } = fitPeriod({ from: at(-10_000), to: NOW }, NOW);

        expect(to.getTime() - from.getTime()).toBe(48 * 3_600_000);
    });
});

describe('steps', () => {
    it('zooms in to the middle half', () => {
        expect(scalePeriod({ from: at(0), to: at(40) }, 0.5, NOW)).toEqual({ from: at(10), to: at(30) });
    });

    it('ends at now instead of the future, with the length asked for', () => {
        expect(scalePeriod({ from: at(30), to: at(60) }, 2, NOW)).toEqual({ from: at(0), to: at(60) });
        expect(shiftPeriod({ from: at(30), to: at(50) }, 1, NOW)).toEqual({ from: at(40), to: at(60) });
    });

    it('goes back in time', () => {
        expect(shiftPeriod({ from: at(30), to: at(50) }, -0.5, NOW)).toEqual({ from: at(20), to: at(40) });
    });

    it('takes a range until now as it stands at this moment', () => {
        const lastHour = { kind: 'last', lengthMs: 3_600_000 } as const;

        expect(stepPeriod('zoomIn', lastHour, NOW)).toEqual({ from: at(15), to: at(45) });
        expect(stepPeriod('earlier', lastHour, NOW)).toEqual({ from: at(-30), to: at(30) });
    });
});
