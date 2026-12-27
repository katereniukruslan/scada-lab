import type { ValueState } from '../value-display/value-display.component';

export const TREND_CHART_TEXTS = {
    zone: 'UTC',
    states: {
        questionable: 'Questionable',
        unreliable: 'Unreliable',
    } satisfies Record<Exclude<ValueState, 'reliable'>, string>,
};
