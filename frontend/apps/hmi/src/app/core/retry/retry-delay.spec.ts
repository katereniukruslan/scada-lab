import { retryDelayMs } from './retry-delay';

const LIMITS = { firstMs: 1_000, maxMs: 30_000 };

describe('retryDelayMs (ADR-0025)', () => {
    it('doubles up to the cap and stays there', () => {
        const delays = [0, 1, 2, 3, 4, 5, 6, 5_000].map((failures) => retryDelayMs(failures, LIMITS, 1));

        expect(delays).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000]);
    });

    it('is random in its second half only: never at once, never the same for every page', () => {
        expect(retryDelayMs(2, LIMITS, 0)).toBe(2_000);
        expect(retryDelayMs(2, LIMITS, 0.5)).toBe(3_000);
    });
});
