import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { timeShare, timeTicks, trendLines, trendZones, valueScale, type TrendZone } from './trend-chart.geometry';
import { TREND_CHART_TEXTS } from './trend-chart.texts';
import type { TrendSpan } from './trend-span';

const DAY = 24 * 60 * 60 * 1000;
const KINDS: readonly TrendZone['kind'][] = ['questionable', 'unreliable', 'gap'];
/** A name fits into a gap at least this wide, in percent; the key below the chart names the narrow ones. */
const NAMED_WIDTH = 30;

/**
 * Values over a range of time. The inputs are the whole contract, with one CSS property for the height,
 * `--hmi-trend-height`: the drawing behind them can be replaced, by a chart library too.
 *
 * It stretches with its parent; texts are HTML around the SVG and keep their size. A value holds until the next one; a
 * gap is never bridged.
 */
@Component({
    selector: 'hmi-trend-chart',
    imports: [DatePipe, DecimalPipe],
    templateUrl: './trend-chart.template.html',
    styleUrl: './trend-chart.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendChart {
    protected readonly texts = TREND_CHART_TEXTS;
    protected readonly namedWidth = NAMED_WIDTH;

    /** In the order of time, inside the range, without overlaps. */
    public readonly spans = input.required<readonly TrendSpan[]>();
    public readonly from = input.required<Date>();
    /** After `from`. */
    public readonly to = input.required<Date>();
    public readonly unit = input.required<string>();
    /** The accessible name: what is drawn. */
    public readonly label = input.required<string>();
    /** What it means that there is no span. */
    public readonly gapText = input.required<string>();

    private readonly range = computed(() => ({ from: this.from(), to: this.to() }));
    private readonly scale = computed(() => valueScale(this.spans()));

    protected readonly zones = computed(() => trendZones(this.spans(), this.range()));
    protected readonly key = computed(() =>
        KINDS.filter((kind) => this.zones().some((zone) => zone.kind === kind)).map((kind) => ({
            kind,
            text: kind === 'gap' ? this.gapText() : this.texts.states[kind],
        })),
    );
    protected readonly lines = computed(() => {
        const scale = this.scale();

        return scale === null ? [] : trendLines(this.spans(), this.range(), scale);
    });

    protected readonly valueTicks = computed(() => {
        const scale = this.scale();

        return scale === null
            ? []
            : scale.ticks.map((value) => ({ value, top: (100 * (scale.max - value)) / (scale.max - scale.min) }));
    });

    protected readonly timeTicks = computed(() =>
        timeTicks(this.range()).map((time) => ({
            time,
            left: timeShare(time, this.range()),
            // Midnight says which day begins.
            format: time.getTime() % DAY === 0 ? 'd MMM' : this.timeFormat(),
        })),
    );

    private readonly timeFormat = computed(() =>
        this.to().getTime() - this.from().getTime() < 5 * 60 * 1000 ? 'HH:mm:ss' : 'HH:mm',
    );
}
