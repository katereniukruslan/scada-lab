import type { TrendRange } from './trend-range';

export const TRENDS_TEXTS = {
    tag: 'Tag',
    chooseTag: 'Choose a tag',
    ranges: 'Time range, until now',
    range: {
        '15m': '15 min',
        '1h': '1 h',
        '6h': '6 h',
        '24h': '24 h',
        '48h': '48 h',
    } satisfies Record<TrendRange, string>,
    noTag: 'Choose a tag to see its history.',
    gap: 'No data collected',
    loading: 'Loading the history…',
};
