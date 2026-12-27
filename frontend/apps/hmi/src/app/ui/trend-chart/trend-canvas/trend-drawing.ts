import uPlot from 'uplot';

import type { ValueState } from '../../value-display/value-display.component';
import type { TimeLabel, TimeRange, TrendColumns, ValueScale } from '../trend-chart.geometry';

/** Everything on the canvas, ready to draw: what it means is decided outside. */
export interface TrendPicture {
    readonly range: TimeRange;
    /** `null` when there is no value to draw. */
    readonly scale: ValueScale | null;
    /** Which states the columns hold, in their order. */
    readonly states: readonly ValueState[];
    readonly columns: TrendColumns;
    readonly timeLabels: readonly TimeLabel[];
    readonly valueText: (value: number) => string;
}

/** The last value read, not a measurement: dashed, as the pointer of the analog indicator (ADR-0016). */
const DASH: Record<ValueState, number[]> = { reliable: [], questionable: [4, 3], unreliable: [4, 3] };
const LINE_WIDTH = 1.5;
/** As wide as the narrowest mark of a zone in the CSS: the line is cut where the mark is. */
const NARROWEST_GAP = 3;

/**
 * The only file that knows uPlot.
 *
 * The page gives the layout, the drawing follows it: the plot of uPlot lies exactly over `frame`, the axes go to the
 * space around it inside `host`. A canvas has no CSS, so colours and the font are read from the host.
 */
export class TrendDrawing {
    private readonly host: HTMLElement;
    private readonly frame: HTMLElement;

    private readonly resized = new ResizeObserver(() => {
        this.fit();
    });
    /** A theme is an attribute of the root element. */
    private readonly restyled = new MutationObserver(() => {
        this.chart?.destroy();
        this.chart = null;
        this.fit();
    });

    private chart: uPlot | null = null;
    private picture: TrendPicture | null = null;
    /** From the edges of the host to the frame: top, right, bottom, left. */
    private around: readonly [number, number, number, number] = [0, 0, 0, 0];

    public constructor(host: HTMLElement, frame: HTMLElement) {
        this.host = host;
        this.frame = frame;
        this.resized.observe(host);
        this.resized.observe(frame);
        this.restyled.observe(host.ownerDocument.documentElement, { attributes: true });
    }

    public show(picture: TrendPicture): void {
        this.picture = picture;

        if (this.chart === null) this.fit();
        else this.chart.setData(toData(picture.columns));
    }

    public destroy(): void {
        this.resized.disconnect();
        this.restyled.disconnect();
        this.chart?.destroy();
        this.chart = null;
    }

    /** An element without a size, a hidden one, has nothing to draw on; its observer calls again. */
    private fit(): void {
        const host = this.host.getBoundingClientRect();
        const frame = this.frame.getBoundingClientRect();
        const size = { width: Math.round(host.width), height: Math.round(host.height) };

        if (this.picture === null || frame.width === 0 || frame.height === 0) return;
        this.around = [
            Math.round(frame.top - host.top),
            Math.round(host.right - frame.right),
            Math.round(host.bottom - frame.bottom),
            Math.round(frame.left - host.left),
        ];

        if (this.chart === null) {
            this.chart = new uPlot(
                { ...size, ...this.options(this.picture.states) },
                toData(this.picture.columns),
                this.host,
            );
        } else {
            this.chart.setSize(size);
        }
    }

    private options(states: readonly ValueState[]): Omit<uPlot.Options, 'width' | 'height'> {
        const style = getComputedStyle(this.host);
        const colour = (name: string): string => style.getPropertyValue(name).trim();
        const axis: uPlot.Axis = {
            stroke: style.color,
            // uPlot scales whole pixels only.
            font: `${style.fontWeight} ${String(Math.round(parseFloat(style.fontSize)))}px ${style.fontFamily}`,
            grid: { stroke: colour('--trend-grid'), width: 1 },
            ticks: { show: false },
        };

        return {
            // The component has its own cursor: by keyboard too, and by segments instead of points.
            cursor: { show: false },
            legend: { show: false },
            padding: [() => this.around[0], () => this.around[1], 0, 0],
            scales: {
                x: { time: false, range: () => this.timeLimits() },
                y: { range: () => this.valueLimits() },
            },
            axes: [
                {
                    ...axis,
                    size: () => this.around[2],
                    gap: 8,
                    splits: () => this.picture?.timeLabels.map(({ time }) => time.getTime()) ?? [],
                    values: () => this.picture?.timeLabels.map(({ text }) => text) ?? [],
                },
                {
                    ...axis,
                    size: () => this.around[3],
                    splits: () => [...(this.picture?.scale?.ticks ?? [])],
                    values: (_chart, ticks) => ticks.map((tick) => this.picture?.valueText(tick) ?? ''),
                },
            ],
            series: [
                {},
                ...states.flatMap((state) => [
                    series(colour('--trend-area')),
                    series(colour('--trend-area')),
                    { ...series(colour('--trend-line')), width: LINE_WIDTH, dash: DASH[state] },
                ]),
            ],
            // Between the highest and the lowest value of the same state.
            bands: states.map((_state, index) => ({
                series: [3 * index + 1, 3 * index + 2],
                fill: colour('--trend-area'),
            })),
        };
    }

    private timeLimits(): [number, number] {
        const range = this.picture?.range;

        return range === undefined ? [0, 1] : [range.from.getTime(), range.to.getTime()];
    }

    private valueLimits(): [number, number] {
        const scale = this.picture?.scale;

        return scale == null ? [0, 1] : [scale.min, scale.max];
    }
}

/** The edges of a band have its colour: a peak as narrow as a pixel stays visible. */
function series(stroke: string): uPlot.Series {
    return {
        stroke,
        width: 1,
        points: { show: false },
        gaps: wideEnoughGaps,
        // Steps, not slopes: a value holds until the next one.
        ...(uPlot.paths.stepped && { paths: uPlot.paths.stepped({ align: 1 }) }),
    };
}

/**
 * uPlot leaves out a gap narrower than a pixel and joins the line across it: half a minute without data would look like
 * a jump of the value.
 */
function wideEnoughGaps(chart: uPlot, seriesIndex: number, first: number, last: number): uPlot.Series.Gaps {
    const times = chart.data[0];
    const values = chart.data[seriesIndex] ?? [];
    const pixel = (index: number): number => Math.round(chart.valToPos(times[index] ?? 0, 'x', true));
    const gaps: uPlot.Series.Gaps = [];
    let lastValue: number | null = null;

    for (let index = first; index <= last; index++) {
        if (values[index] == null) continue;

        if (lastValue !== null && index > lastValue + 1) {
            const from = pixel(lastValue);
            // The step up to the next value is drawn in the middle of its pixel: half of the line would stick out.
            const to = pixel(index) + Math.ceil((LINE_WIDTH * uPlot.pxRatio) / 2);
            gaps.push([from, Math.max(to, from + NARROWEST_GAP * uPlot.pxRatio)]);
        }
        lastValue = index;
    }

    return gaps;
}

function toData({ times, lines }: TrendColumns): uPlot.AlignedData {
    return [[...times], ...lines.map((values) => [...values])];
}
