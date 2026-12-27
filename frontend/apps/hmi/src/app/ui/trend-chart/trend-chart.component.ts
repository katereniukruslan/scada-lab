import { DecimalPipe, formatNumber } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID, signal } from '@angular/core';

import { TIME_DISPLAY } from '../time-display/time-display';
import {
    durations,
    segmentIndexAt,
    timeShare,
    timeTicks,
    trendLines,
    trendSegments,
    trendZones,
    valueScale,
    type TrendSegment,
    type TrendZone,
} from './trend-chart.geometry';
import { TREND_CHART_TEXTS } from './trend-chart.texts';
import type { TrendSpan } from './trend-span';

const DAY = 24 * 60 * 60 * 1000;
const KINDS: readonly TrendZone['kind'][] = ['questionable', 'unreliable', 'gap'];
/** A name fits into a gap at least this wide, in percent; the key below the chart names the narrow ones. */
const NAMED_WIDTH = 30;
/** Of the range, for Page Up and Page Down. */
const LARGE_STEP = 0.1;

/**
 * Values over a range of time. The inputs are the whole contract, with one CSS property for the height,
 * `--hmi-trend-height`: the drawing behind them can be replaced, by a chart library too.
 *
 * It stretches with its parent; texts are HTML around the SVG and keep their size. A value holds until the next one; a
 * gap is never bridged.
 *
 * The cursor follows the pointer; a click pins it. By keyboard it is a slider: an arrow goes to the next segment, so
 * the shortest one can be reached (ADR-0016). A screen reader hears the reading, and the key under the chart sums up.
 */
@Component({
    selector: 'hmi-trend-chart',
    imports: [DecimalPipe],
    templateUrl: './trend-chart.template.html',
    styleUrl: './trend-chart.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendChart {
    private readonly locale = inject(LOCALE_ID);

    protected readonly display = inject(TIME_DISPLAY);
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

    private readonly pointed = signal<Date | null>(null);
    private readonly pinned = signal<Date | null>(null);

    private readonly range = computed(() => ({ from: this.from(), to: this.to() }));
    private readonly scale = computed(() => valueScale(this.spans()));
    private readonly segments = computed(() => trendSegments(this.spans(), this.range()));

    protected readonly zones = computed(() => trendZones(this.segments(), this.range()));
    protected readonly key = computed(() => {
        const lasted = durations(this.segments());

        return KINDS.flatMap((kind) => {
            const ms = lasted.get(kind);
            const name = kind === 'gap' ? this.gapText() : this.texts.states[kind];

            return ms === undefined ? [] : [{ kind, text: `${name}: ${this.texts.duration(ms)}` }];
        });
    });

    protected readonly summary = computed(() => {
        const reliable = this.spans().filter(({ state }) => state === 'reliable');
        const lows = reliable.flatMap(({ min }) => min ?? []);
        const highs = reliable.flatMap(({ max }) => max ?? []);
        const low = lows.reduce((a, b) => Math.min(a, b), Infinity);
        const high = highs.reduce((a, b) => Math.max(a, b), -Infinity);

        return low > high ? this.texts.noReliableValues : `${this.texts.reliableValues}: ${this.valueText(low, high)}`;
    });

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
        timeTicks(this.range(), this.display.offsetMs(this.from())).map((time) => ({
            time,
            left: timeShare(time, this.range()),
            // Midnight says which day begins.
            text: this.display.format(time, this.clockMs(time) % DAY === 0 ? 'day' : this.tickStyle()),
        })),
    );

    private readonly tickStyle = computed(() =>
        this.to().getTime() - this.from().getTime() < 5 * 60 * 1000 ? 'time' : 'short',
    );

    protected readonly zoneText = computed(() => this.display.zoneName(this.to()));

    /** The range may move on under a cursor that stands still: it stays at the edge. */
    protected readonly cursor = computed(() => {
        const time = this.pointed() ?? this.pinned();
        const segments = this.segments();

        if (time === null) return null;
        const inside = this.inRange(time.getTime());
        const segment = segments[segmentIndexAt(segments, inside)];

        return segment === undefined
            ? null
            : { left: timeShare(inside, this.range()), text: `${this.timeText(inside)}  ${this.reading(segment)}` };
    });

    protected point(event: PointerEvent, area: HTMLElement): void {
        this.pointed.set(this.timeAt(event, area));
    }

    protected leave(): void {
        this.pointed.set(null);
    }

    protected pin(event: PointerEvent, area: HTMLElement): void {
        this.pinned.set(this.timeAt(event, area));
    }

    protected focus(): void {
        if (this.pinned() === null) this.pinned.set(this.segments().at(-1)?.from ?? null);
    }

    protected blur(): void {
        this.pinned.set(null);
    }

    protected move(event: KeyboardEvent): void {
        const time = this.keyTarget(event.key);

        if (time === null) return;
        event.preventDefault(); // the page must not scroll
        this.pinned.set(time);
    }

    private keyTarget(key: string): Date | null {
        const segments = this.segments();
        const now = this.pinned() ?? this.to();
        const index = segmentIndexAt(segments, this.inRange(now.getTime()));
        const page = (this.to().getTime() - this.from().getTime()) * LARGE_STEP;

        switch (key) {
            case 'ArrowLeft':
            case 'ArrowDown':
                return segments[Math.max(0, index - 1)]?.from ?? null;
            case 'ArrowRight':
            case 'ArrowUp':
                return segments[Math.min(segments.length - 1, index + 1)]?.from ?? null;
            case 'PageDown':
                return this.inRange(now.getTime() - page);
            case 'PageUp':
                return this.inRange(now.getTime() + page);
            case 'Home':
                return this.from();
            case 'End':
                return this.to();
            default:
                return null;
        }
    }

    private timeAt(event: PointerEvent, area: HTMLElement): Date {
        const { left, width } = area.getBoundingClientRect();
        const from = this.from().getTime();

        return this.inRange(from + ((event.clientX - left) / width) * (this.to().getTime() - from));
    }

    private inRange(ms: number): Date {
        return new Date(Math.min(this.to().getTime(), Math.max(this.from().getTime(), ms)));
    }

    private reading({ kind, min, max }: TrendSegment): string {
        if (kind === 'gap') return this.gapText();
        const value = min === null || max === null ? this.texts.noValue : this.valueText(min, max);

        return kind === 'reliable' ? value : `${value} (${this.texts.states[kind].toLowerCase()})`;
    }

    private valueText(min: number, max: number): string {
        const [low, high] = [min, max].map((value) => formatNumber(value, this.locale, '1.0-2'));

        return `${low === high ? String(low) : `${String(low)} to ${String(high)}`} ${this.unit()}`.trimEnd();
    }

    private timeText(time: Date): string {
        const isOneDay = Math.floor(this.clockMs(this.from()) / DAY) === Math.floor(this.clockMs(this.to()) / DAY);

        return `${this.display.format(time, isOneDay ? 'time' : 'dateTime')} ${this.display.zoneName(time)}`;
    }

    /** As if the clock of the zone were UTC: a day ends where it ends there. */
    private clockMs(time: Date): number {
        return time.getTime() + this.display.offsetMs(time);
    }
}
