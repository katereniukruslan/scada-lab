import { trendPeriod } from './trend-period';

const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 26, 10, minute));
const NOW = at(60);

describe('trendPeriod.of', () => {
    it('takes two moments of the address', () => {
        expect(trendPeriod.of('1h', at(10).toISOString(), at(20).toISOString(), NOW)).toEqual({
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
        expect(trendPeriod.of('15m', from, to, NOW)).toEqual({ kind: 'last', lengthMs: 15 * 60_000 });
    });
});

describe('trendPeriod.of, with moments the screen would not offer', () => {
    it.each([
        ['a second', at(10), new Date(at(10).getTime() + 1_000), 10_000],
        ['a week', at(-7 * 24 * 60), at(0), 48 * 3_600_000],
        ['the future', at(90), at(100), 10 * 60_000],
    ])('keeps the limits of the screen for %s', (_name, from, to, lengthMs) => {
        const period = trendPeriod.of('1h', from.toISOString(), to.toISOString(), NOW);

        if (period.kind !== 'fixed') throw new Error('Not a fixed period.');

        expect(period.to.getTime() - period.from.getTime()).toBe(lengthMs);
        expect(period.to.getTime()).toBeLessThanOrEqual(NOW.getTime());
    });
});

describe('trendPeriod.fit', () => {
    it('widens a period too short to show around its middle', () => {
        const { from, to } = trendPeriod.fit({ from: at(10), to: new Date(at(10).getTime() + 2_000) }, NOW);

        expect([from, to].map((time) => time.getTime() - at(10).getTime())).toEqual([-4_000, 6_000]);
    });

    it('is never longer than the history', () => {
        const { from, to } = trendPeriod.fit({ from: at(-10_000), to: NOW }, NOW);

        expect(to.getTime() - from.getTime()).toBe(48 * 3_600_000);
    });
});

describe('trendPeriod.step', () => {
    it('zooms in to the middle half', () => {
        expect(trendPeriod.step('zoomIn', { kind: 'fixed', from: at(0), to: at(40) }, NOW)).toEqual({
            from: at(10),
            to: at(30),
        });
    });

    it('ends at now instead of the future, with the length asked for', () => {
        expect(trendPeriod.step('zoomOut', { kind: 'fixed', from: at(30), to: at(60) }, NOW)).toEqual({
            from: at(0),
            to: at(60),
        });
        expect(trendPeriod.step('later', { kind: 'fixed', from: at(40), to: at(60) }, NOW)).toEqual({
            from: at(40),
            to: at(60),
        });
    });

    it('goes back in time', () => {
        expect(trendPeriod.step('earlier', { kind: 'fixed', from: at(30), to: at(50) }, NOW)).toEqual({
            from: at(20),
            to: at(40),
        });
    });

    it('takes a range until now as it stands at this moment', () => {
        const lastHour = { kind: 'last', lengthMs: 3_600_000 } as const;

        expect(trendPeriod.step('zoomIn', lastHour, NOW)).toEqual({ from: at(15), to: at(45) });
        expect(trendPeriod.step('earlier', lastHour, NOW)).toEqual({ from: at(-30), to: at(30) });
    });
});
