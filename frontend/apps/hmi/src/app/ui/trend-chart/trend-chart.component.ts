import { formatNumber } from '@angular/common';
import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    ErrorHandler,
    inject,
    input,
    LOCALE_ID,
    output,
    PendingTasks,
    signal,
    viewChild,
} from '@angular/core';

import { TIME_DISPLAY } from '../time-display/time-display';
import {
    durations,
    segmentIndexAt,
    timeLabels,
    timeShare,
    trendColumns,
    trendSegments,
    trendZones,
    valueScale,
    type TimeRange,
    type TrendSegment,
    type TrendZone,
} from './trend-chart.geometry';
import { TREND_CHART_TEXTS } from './trend-chart.texts';
import type { TrendDrawing, TrendPicture } from './trend-drawing';
import type { TrendSpan } from './trend-span';

const DAY = 24 * 60 * 60 * 1000;
const KINDS: readonly TrendZone['kind'][] = ['questionable', 'unreliable', 'gap'];
/** A name fits into a gap at least this wide, in percent; the key below the chart names the narrow ones. */
const NAMED_WIDTH = 30;
/** In the order the drawing takes them. */
const LINE_STATES = ['reliable', 'questionable', 'unreliable'] as const;
/** In pixels: a shorter way of the pointer is a click that was not quite still. */
const DRAG_DISTANCE = 5;
/** Of the range, for Page Up and Page Down. */
const LARGE_STEP = 0.1;

type Anchor =
    | { readonly by: 'keyboard'; readonly time: Date }
    | { readonly by: 'pointer'; readonly time: Date; readonly clientX: number };

/** The drawing code comes from the server on demand, so it can be late or not come at all. */
type DrawingState =
    { readonly state: 'loading' | 'error' } | { readonly state: 'result'; readonly value: TrendDrawing };

/**
 * Values over a range of time. The inputs are the whole contract, with one CSS property for the height,
 * `--hmi-trend-height`: the drawing behind them can be replaced, by a chart library too.
 *
 * uPlot draws the axes and the lines (`trend-drawing.ts`). What a canvas cannot tell a screen reader is HTML: the marks
 * of quality, the cursor and the key. A value holds until the next one; a gap is never bridged.
 *
 * The cursor follows the pointer; a click pins it. By keyboard it is a slider: an arrow goes to the next segment, so
 * the shortest one can be reached (ADR-0016). With `selectable` a drag, or Shift with those keys and then Enter, selects a
 * period; what follows is the parent's business. A screen reader hears the reading, and the key under the chart sums up.
 */
@Component({
    selector: 'hmi-trend-chart',
    templateUrl: './trend-chart.template.html',
    styleUrl: './trend-chart.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendChart {
    private readonly locale = inject(LOCALE_ID);
    private readonly destroyRef = inject(DestroyRef);
    private readonly errorHandler = inject(ErrorHandler);
    private readonly pendingTasks = inject(PendingTasks);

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

    /** Whether a period can be selected. A drag needs another way beside it, for example buttons (WCAG 2.5.7). */
    public readonly selectable = input(false);

    public readonly periodSelected = output<TimeRange>();

    private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
    private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');

    protected readonly drawing = signal<DrawingState>({ state: 'loading' });
    private readonly pointed = signal<Date | null>(null);
    private readonly pinned = signal<Date | null>(null);
    /** Where a selection began; its other end is the cursor. */
    private readonly anchor = signal<Anchor | null>(null);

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

    private readonly picture = computed<TrendPicture>(() => ({
        range: this.range(),
        scale: this.scale(),
        states: LINE_STATES,
        columns: trendColumns(this.segments(), LINE_STATES),
        timeLabels: timeLabels(this.range(), this.display),
        valueText: (value) => formatNumber(value, this.locale, '1.0-6'),
    }));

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

    private readonly selection = computed<TimeRange | null>(() => {
        const anchor = this.anchor();
        const end = anchor?.by === 'pointer' ? this.pointed() : this.pinned();

        if (anchor === null || end === null) return null;
        const [from, to] = [anchor.time.getTime(), end.getTime()].sort((a, b) => a - b).map((ms) => this.inRange(ms));

        return from === undefined || to === undefined || from >= to ? null : { from, to };
    });

    protected readonly band = computed(() => {
        const selection = this.selection();

        if (selection === null) return null;
        const left = timeShare(selection.from, this.range());

        return { left, width: timeShare(selection.to, this.range()) - left };
    });

    /** What is under the cursor, or how long the selection is. */
    protected readonly said = computed(() => {
        const selection = this.selection();

        if (selection === null) return this.cursor()?.text;
        const { from, to } = selection;

        return this.texts.selection(
            this.timeText(from),
            this.timeText(to),
            this.texts.duration(to.getTime() - from.getTime()),
        );
    });

    public constructor() {
        afterNextRender(() => {
            this.pendingTasks.run(() => this.loadDrawing());
        });

        effect(() => {
            const drawing = this.drawing();

            if (drawing.state === 'result') drawing.value.show(this.picture());
        });
    }

    protected point(event: PointerEvent, area: HTMLElement): void {
        this.pointed.set(this.timeAt(event, area));
    }

    protected leave(): void {
        if (this.anchor()?.by !== 'pointer') this.pointed.set(null);
    }

    protected press(event: PointerEvent, area: HTMLElement): void {
        if (event.button !== 0) return;
        const time = this.timeAt(event, area);
        this.pinned.set(time);
        this.anchor.set(null);

        // A finger moves the cursor and scrolls the page; it has the other way.
        if (!this.selectable() || event.pointerType === 'touch') return;
        this.pointed.set(time);
        this.anchor.set({ by: 'pointer', time, clientX: event.clientX });
        area.setPointerCapture(event.pointerId); // a drag may end outside the plot
    }

    protected release(event: PointerEvent): void {
        const anchor = this.anchor();

        if (anchor?.by !== 'pointer') return;
        if (Math.abs(event.clientX - anchor.clientX) >= DRAG_DISTANCE) this.select();
        this.anchor.set(null);
    }

    protected cancel(): void {
        this.anchor.set(null);
        this.pointed.set(null);
    }

    protected focus(): void {
        if (this.pinned() === null) this.pinned.set(this.segments().at(-1)?.from ?? null);
    }

    protected blur(): void {
        this.anchor.set(null);
        this.pinned.set(null);
    }

    protected move(event: KeyboardEvent): void {
        if (event.key === 'Enter' || event.key === 'Escape') {
            if (event.key === 'Enter') this.select();
            this.anchor.set(null);

            return;
        }

        const time = this.keyTarget(event.key);

        if (time === null) return;
        event.preventDefault(); // the page must not scroll

        if (!event.shiftKey || !this.selectable()) this.anchor.set(null);
        else if (this.anchor() === null) this.anchor.set({ by: 'keyboard', time: this.pinned() ?? this.to() });
        this.pinned.set(time);
    }

    private select(): void {
        const selection = this.selection();

        if (selection !== null) this.periodSelected.emit(selection);
    }

    private async loadDrawing(): Promise<void> {
        try {
            const { TrendDrawing } = await import('./trend-drawing');

            if (this.destroyRef.destroyed) return;
            const value = new TrendDrawing(this.canvas().nativeElement, this.area().nativeElement);
            this.destroyRef.onDestroy(() => {
                value.destroy();
            });
            this.drawing.set({ state: 'result', value });
        } catch (error) {
            this.drawing.set({ state: 'error' });
            this.errorHandler.handleError(error);
        }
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
