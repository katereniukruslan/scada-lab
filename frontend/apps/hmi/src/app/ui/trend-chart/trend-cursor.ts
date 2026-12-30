import { computed, signal, type Signal } from '@angular/core';

import { segmentIndexAt, timeWithin, type TimeRange, type TrendSegment } from './trend-chart.geometry';

const LARGE_STEP = 0.1;

interface Anchor {
    readonly by: 'keyboard' | 'pointer';
    readonly time: Date;
}

/** Where the cursor of the chart is and which period is selected. It knows time only: pixels stay in the component. */
export class TrendCursor {
    private readonly range: Signal<TimeRange>;
    private readonly segments: Signal<readonly TrendSegment[]>;

    private readonly pointed = signal<Date | null>(null);
    private readonly pinned = signal<Date | null>(null);
    private readonly anchor = signal<Anchor | null>(null);

    public readonly time = computed(() => {
        const time = this.pointed() ?? this.pinned();

        return time === null ? null : timeWithin(time.getTime(), this.range());
    });

    public readonly selection = computed<TimeRange | null>(() => {
        const anchor = this.anchor();
        const end = anchor?.by === 'pointer' ? this.pointed() : this.pinned();

        if (anchor === null || end === null) return null;
        const [from, to] = [anchor.time.getTime(), end.getTime()]
            .sort((a, b) => a - b)
            .map((ms) => timeWithin(ms, this.range()));

        return from === undefined || to === undefined || from >= to ? null : { from, to };
    });

    public readonly isDragged = computed(() => this.anchor()?.by === 'pointer');

    public constructor(range: Signal<TimeRange>, segments: Signal<readonly TrendSegment[]>) {
        this.range = range;
        this.segments = segments;
    }

    public point(time: Date): void {
        this.pointed.set(time);
    }

    public leave(): void {
        if (!this.isDragged()) this.pointed.set(null);
    }

    public pin(time: Date): void {
        this.pinned.set(time);
        this.deselect();
    }

    public drag(time: Date): void {
        this.pointed.set(time);
        this.anchor.set({ by: 'pointer', time });
    }

    public cancelDrag(): void {
        this.deselect();
        this.pointed.set(null);
    }

    public deselect(): void {
        this.anchor.set(null);
    }

    public focus(): void {
        if (this.pinned() === null) this.pinned.set(this.segments().at(-1)?.from ?? null);
    }

    public blur(): void {
        this.deselect();
        this.pinned.set(null);
    }

    /** `false` when the key does not move the cursor, so it belongs to the page. */
    public move(key: string, selects: boolean): boolean {
        const time = this.target(key);

        if (time === null) return false;

        if (!selects) this.deselect();
        else if (this.anchor() === null) this.anchor.set({ by: 'keyboard', time: this.place() });
        this.pinned.set(time);

        return true;
    }

    private place(): Date {
        return this.pinned() ?? this.range().to;
    }

    private target(key: string): Date | null {
        const segments = this.segments();
        const range = this.range();
        const now = this.place().getTime();
        const index = segmentIndexAt(segments, timeWithin(now, range));
        const page = (range.to.getTime() - range.from.getTime()) * LARGE_STEP;

        switch (key) {
            case 'ArrowLeft':
            case 'ArrowDown':
                return segments[Math.max(0, index - 1)]?.from ?? null;
            case 'ArrowRight':
            case 'ArrowUp':
                return segments[Math.min(segments.length - 1, index + 1)]?.from ?? null;
            case 'PageDown':
                return timeWithin(now - page, range);
            case 'PageUp':
                return timeWithin(now + page, range);
            case 'Home':
                return range.from;
            case 'End':
                return range.to;
            default:
                return null;
        }
    }
}
