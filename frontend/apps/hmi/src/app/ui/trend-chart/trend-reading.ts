import { formatNumber } from '@angular/common';

import type { TimeFormat } from '../time-format/time-format';
import type { TimeRange, TrendSegment } from './trend-chart.geometry';
import { TREND_CHART_TEXTS } from './trend-chart.texts';

const DAY = 24 * 60 * 60 * 1000;

interface ValueWords {
    readonly locale: string;
    readonly unit: string;
}

function value(min: number, max: number, { locale, unit }: ValueWords): string {
    const [low, high] = [min, max].map((bound) => formatNumber(bound, locale, '1.0-2'));

    return `${low === high ? String(low) : `${String(low)} to ${String(high)}`} ${unit}`.trimEnd();
}

function segment({ kind, min, max, mean }: TrendSegment, words: ValueWords & { readonly gap: string }): string {
    if (kind === 'gap') return words.gap;
    const text =
        min === null || max === null || mean === null ? TREND_CHART_TEXTS.noValue : span(min, max, mean, words);

    return kind === 'reliable' ? text : `${text} (${TREND_CHART_TEXTS.states[kind].toLowerCase()})`;
}

function moment(time: Date, { from, to }: TimeRange, timeFormat: TimeFormat): string {
    // As if the clock of the zone were UTC: a day ends where it ends there.
    const [first, last] = [from, to].map((end) => Math.floor((end.getTime() + timeFormat.offsetMs(end)) / DAY));

    return `${timeFormat.format(time, first === last ? 'time' : 'dateTime')} ${timeFormat.zoneName(time)}`;
}

function span(min: number, max: number, mean: number, words: ValueWords): string {
    return min === max
        ? value(min, max, words)
        : TREND_CHART_TEXTS.mean(value(mean, mean, words), value(min, max, words));
}

export const trendReading = { value, segment, moment };
