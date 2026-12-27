import type { ValueState } from '../value-display/value-display.component';

const SECOND = 1000;
const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const TREND_CHART_TEXTS = {
    states: {
        questionable: 'Questionable',
        unreliable: 'Unreliable',
    } satisfies Record<Exclude<ValueState, 'reliable'>, string>,

    mean: (mean: string, range: string): string => `mean ${mean}, ${range}`,
    band: 'Line: mean by time. Band: lowest to highest.',
    noValue: 'No data',
    reliableValues: 'Reliable values',
    noReliableValues: 'No reliable values',
    notDrawn: 'The line could not be drawn. Reload the page.',
    howToSelect: 'Drag over a period to zoom in. By keyboard: Shift with the arrows, then Enter.',
    selection: (from: string, to: string, duration: string): string => `${from} to ${to}  (${duration})`,
    cursor: (label: string): string => `${label}: cursor`,
    duration: (ms: number): string => {
        const seconds = Math.round(ms / SECOND);

        if (seconds < 1) return 'under 1 s';
        if (seconds < MINUTE) return `${String(seconds)} s`;
        const [large, small, largeUnit, smallUnit] =
            seconds < HOUR
                ? [Math.floor(seconds / MINUTE), seconds % MINUTE, 'min', 's']
                : [Math.floor(seconds / HOUR), Math.floor((seconds % HOUR) / MINUTE), 'h', 'min'];

        return `${String(large)} ${largeUnit}${small === 0 ? '' : ` ${String(small)} ${smallUnit}`}`;
    },
};
