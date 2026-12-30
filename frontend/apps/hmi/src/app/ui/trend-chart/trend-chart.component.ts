import { formatNumber } from '@angular/common';
import { Component, computed, inject, input, LOCALE_ID, output } from '@angular/core';

import { TIME_FORMAT } from '../time-format/time-format';
import { TrendCanvas } from './trend-canvas/trend-canvas.component';
import type { TrendPicture } from './trend-canvas/trend-drawing';
import {
    segmentIndexAt,
    timeLabels,
    timeShare,
    timeWithin,
    trendColumns,
    trendSegments,
    trendZones,
    valueScale,
    type TimeRange,
} from './trend-chart.geometry';
import { TREND_CHART_TEXTS } from './trend-chart.texts';
import { TrendCursor } from './trend-cursor';
import { TrendKey } from './trend-key/trend-key.component';
import { trendReading } from './trend-reading';
import type { TrendSpan } from './trend-span';

const NAMED_WIDTH = 30;
const LINE_STATES = ['reliable', 'questionable', 'unreliable'] as const;
const DRAG_DISTANCE = 5;

@Component({
    selector: 'hmi-trend-chart',
    imports: [TrendCanvas, TrendKey],
    templateUrl: './trend-chart.template.html',
    styleUrls: ['./trend-marks.style.css', './trend-chart.style.css'],
})
export class TrendChart {
    private readonly locale = inject(LOCALE_ID);

    protected readonly timeFormat = inject(TIME_FORMAT);
    protected readonly texts = TREND_CHART_TEXTS;
    protected readonly namedWidth = NAMED_WIDTH;

    public readonly spans = input.required<readonly TrendSpan[]>();
    public readonly from = input.required<Date>();
    public readonly to = input.required<Date>();
    public readonly unit = input.required<string>();
    public readonly label = input.required<string>();
    public readonly gapText = input.required<string>();

    public readonly selectable = input(false);

    public readonly periodSelected = output<TimeRange>();

    private readonly range = computed(() => ({ from: this.from(), to: this.to() }));
    private readonly scale = computed(() => valueScale(this.spans()));
    protected readonly segments = computed(() => trendSegments(this.spans(), this.range()));
    private readonly words = computed(() => ({ locale: this.locale, unit: this.unit(), gap: this.gapText() }));

    protected readonly cursor = new TrendCursor(this.range, this.segments);
    private pressedX = 0;

    protected readonly zones = computed(() => trendZones(this.segments(), this.range()));

    protected readonly picture = computed<TrendPicture>(() => ({
        range: this.range(),
        scale: this.scale(),
        states: LINE_STATES,
        columns: trendColumns(this.segments(), LINE_STATES),
        timeLabels: timeLabels(this.range(), this.timeFormat),
        valueText: (value) => formatNumber(value, this.locale, '1.0-6'),
    }));

    protected readonly zoneText = computed(() => this.timeFormat.zoneName(this.to()));

    protected readonly reading = computed(() => {
        const time = this.cursor.time();
        const segments = this.segments();

        if (time === null) return null;
        const segment = segments[segmentIndexAt(segments, time)];

        return segment === undefined
            ? null
            : {
                  left: timeShare(time, this.range()),
                  text: `${this.timeText(time)}  ${trendReading.segment(segment, this.words())}`,
              };
    });

    protected readonly band = computed(() => {
        const selection = this.cursor.selection();

        if (selection === null) return null;
        const left = timeShare(selection.from, this.range());

        return { left, width: timeShare(selection.to, this.range()) - left };
    });

    protected readonly said = computed(() => {
        const selection = this.cursor.selection();

        if (selection === null) return this.reading()?.text;
        const { from, to } = selection;

        return this.texts.selection(
            this.timeText(from),
            this.timeText(to),
            this.texts.duration(to.getTime() - from.getTime()),
        );
    });

    protected point(event: PointerEvent, area: HTMLElement): void {
        this.cursor.point(this.timeAt(event, area));
    }

    protected press(event: PointerEvent, area: HTMLElement): void {
        if (event.button !== 0) return;
        const time = this.timeAt(event, area);
        this.cursor.pin(time);

        if (!this.selectable() || event.pointerType === 'touch') return;
        this.cursor.drag(time);
        this.pressedX = event.clientX;
        area.setPointerCapture(event.pointerId);
    }

    protected release(event: PointerEvent): void {
        if (!this.cursor.isDragged()) return;
        if (Math.abs(event.clientX - this.pressedX) >= DRAG_DISTANCE) this.select();
        this.cursor.deselect();
    }

    protected move(event: KeyboardEvent): void {
        if (event.key === 'Enter' || event.key === 'Escape') {
            if (event.key === 'Enter') this.select();
            this.cursor.deselect();

            return;
        }

        if (this.cursor.move(event.key, event.shiftKey && this.selectable())) event.preventDefault();
    }

    private select(): void {
        const selection = this.cursor.selection();

        if (selection !== null) this.periodSelected.emit(selection);
    }

    private timeAt(event: PointerEvent, area: HTMLElement): Date {
        const { left, width } = area.getBoundingClientRect();
        const { from, to } = this.range();
        const share = (event.clientX - left) / width;

        return timeWithin(from.getTime() + share * (to.getTime() - from.getTime()), this.range());
    }

    private timeText(time: Date): string {
        return trendReading.moment(time, this.range(), this.timeFormat);
    }
}
