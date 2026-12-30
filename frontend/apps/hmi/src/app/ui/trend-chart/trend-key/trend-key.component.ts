import { Component, computed, inject, input, LOCALE_ID } from '@angular/core';

import { durations, type TrendSegment, type TrendZone } from '../trend-chart.geometry';
import { TREND_CHART_TEXTS } from '../trend-chart.texts';
import { trendReading } from '../trend-reading';
import type { TrendSpan } from '../trend-span';

const KINDS: readonly TrendZone['kind'][] = ['questionable', 'unreliable', 'gap'];

@Component({
    selector: 'hmi-trend-key',
    templateUrl: './trend-key.template.html',
    styleUrls: ['../trend-marks.style.css', './trend-key.style.css'],
})
export class TrendKey {
    private readonly locale = inject(LOCALE_ID);

    public readonly spans = input.required<readonly TrendSpan[]>();
    public readonly segments = input.required<readonly TrendSegment[]>();
    public readonly unit = input.required<string>();
    public readonly gapText = input.required<string>();

    protected readonly texts = TREND_CHART_TEXTS;

    protected readonly marks = computed(() => {
        const lasted = durations(this.segments());

        return KINDS.flatMap((kind) => {
            const ms = lasted.get(kind);
            const name = kind === 'gap' ? this.gapText() : this.texts.states[kind];

            return ms === undefined ? [] : [{ kind, text: `${name}: ${this.texts.duration(ms)}` }];
        });
    });

    protected readonly hasBand = computed(() => this.spans().some(({ min, max }) => min !== max));

    protected readonly summary = computed(() => {
        const reliable = this.spans().filter(({ state }) => state === 'reliable');
        const lows = reliable.flatMap(({ min }) => min ?? []);
        const highs = reliable.flatMap(({ max }) => max ?? []);
        const low = lows.reduce((a, b) => Math.min(a, b), Infinity);
        const high = highs.reduce((a, b) => Math.max(a, b), -Infinity);

        return low > high
            ? this.texts.noReliableValues
            : `${this.texts.reliableValues}: ${trendReading.value(low, high, { locale: this.locale, unit: this.unit() })}`;
    });
}
