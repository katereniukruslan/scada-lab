const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** As in the URL. The longest is all the history the server keeps (ADR-0042). */
export const TREND_RANGES = ['15m', '1h', '6h', '24h', '48h'] as const;

export type TrendRange = (typeof TREND_RANGES)[number];

export const TREND_RANGE_MS: Record<TrendRange, number> = {
    '15m': 15 * MINUTE,
    '1h': HOUR,
    '6h': 6 * HOUR,
    '24h': 24 * HOUR,
    '48h': 48 * HOUR,
};

/** An address may be typed by hand: anything unknown is an hour. */
export function trendRangeOf(text: string | null): TrendRange {
    return TREND_RANGES.find((range) => range === text) ?? '1h';
}
