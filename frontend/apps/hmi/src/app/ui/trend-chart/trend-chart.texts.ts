import type { TrendZone } from './trend-chart.geometry';

export const TREND_CHART_TEXTS = {
    zone: 'UTC',
    zones: {
        questionable: 'Questionable',
        unreliable: 'Unreliable',
        gap: 'No data collected',
    } satisfies Record<TrendZone['kind'], string>,
};
