import type { ValueState } from '../value-display/value-display.component';
import type { TrendSpan } from './trend-span';

export interface TimeRange {
    readonly from: Date;
    readonly to: Date;
}

export interface ValueScale {
    readonly min: number;
    readonly max: number;
    readonly ticks: readonly number[];
}

/** A span, or the time between two of them. The segments cover the whole range. */
export interface TrendSegment {
    readonly from: Date;
    readonly to: Date;
    readonly kind: ValueState | 'gap';
    readonly min: number | null;
    readonly max: number | null;
}

/** A stretch of time that needs a mark of its own, in percent of the width. */
export interface TrendZone {
    readonly kind: Exclude<TrendSegment['kind'], 'reliable'>;
    readonly left: number;
    readonly width: number;
}

/** An unbroken piece of the line, as SVG paths in a box of 100 by 100. */
export interface TrendLine {
    readonly state: ValueState;
    readonly edges: string;
    readonly area: string;
}

interface ValuedSpan extends TrendSpan {
    readonly min: number;
    readonly max: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const TIME_STEPS = [
    ...[1, 2, 5, 10, 15, 30].map((seconds) => seconds * SECOND),
    ...[1, 2, 5, 10, 15, 30].map((minutes) => minutes * MINUTE),
    ...[1, 2, 3, 6, 12, 24].map((hours) => hours * HOUR),
];
const MAX_TIME_TICKS = 6;
const VALUE_INTERVALS = 4;

/** Round numbers around all values; `null` when there is no value to draw. */
export function valueScale(spans: readonly TrendSpan[]): ValueScale | null {
    let low = Infinity;
    let high = -Infinity;

    for (const { min, max } of spans.filter(hasValue)) {
        low = Math.min(low, min);
        high = Math.max(high, max);
    }

    if (low > high) return null;

    if (low === high) {
        // One value has no scale of its own: it goes to the middle.
        const margin = Math.abs(low) * 0.1 || 1;
        low -= margin;
        high += margin;
    }

    const step = roundStep((high - low) / VALUE_INTERVALS);
    const first = Math.floor(low / step);
    const last = Math.ceil(high / step);
    // Multiplied, not added up: 0.1 + 0.2 is not 0.3.
    const ticks = Array.from({ length: last - first + 1 }, (_, index) =>
        Number(((first + index) * step).toPrecision(12)),
    );

    return { min: first * step, max: last * step, ticks };
}

/** Moments inside the range that are round on a clock `offsetMs` ahead of UTC. */
export function timeTicks({ from, to }: TimeRange, offsetMs: number): readonly Date[] {
    const length = to.getTime() - from.getTime();
    const step = TIME_STEPS.find((candidate) => length / candidate <= MAX_TIME_TICKS) ?? roundDays(length);
    const ticks: Date[] = [];

    for (
        let time = Math.ceil((from.getTime() + offsetMs) / step) * step - offsetMs;
        time <= to.getTime();
        time += step
    ) {
        ticks.push(new Date(time));
    }

    return ticks;
}

/** The spans with the gaps before, between and after them. */
export function trendSegments(spans: readonly TrendSpan[], range: TimeRange): readonly TrendSegment[] {
    const segments: TrendSegment[] = [];
    let covered = range.from;

    const addGap = (to: Date): void => {
        if (to > covered) segments.push({ from: covered, to, kind: 'gap', min: null, max: null });
    };

    for (const { from, to, state, min, max } of spans) {
        addGap(from);
        segments.push({ from, to, kind: state, min, max });
        covered = to;
    }
    addGap(range.to);

    return segments;
}

/** The place of the segment that holds the moment; the nearest one for a moment outside the range. */
export function segmentIndexAt(segments: readonly TrendSegment[], time: Date): number {
    const next = segments.findIndex(({ to }) => time < to);

    return next === -1 ? segments.length - 1 : next;
}

/** How long each kind lasted, in ms; a kind that did not happen is not there. */
export function durations(segments: readonly TrendSegment[]): ReadonlyMap<TrendSegment['kind'], number> {
    const total = new Map<TrendSegment['kind'], number>();

    for (const { kind, from, to } of segments) {
        total.set(kind, (total.get(kind) ?? 0) + to.getTime() - from.getTime());
    }

    return total;
}

/** Where the line cannot be trusted, and where there is no span. */
export function trendZones(segments: readonly TrendSegment[], range: TimeRange): readonly TrendZone[] {
    return segments.flatMap(({ kind, from, to }) => {
        if (kind === 'reliable') return [];
        const left = timeShare(from, range);

        return [{ kind, left, width: round(timeShare(to, range) - left) }];
    });
}

/** The line breaks at a gap, at a missing value and where the state changes. */
export function trendLines(spans: readonly TrendSpan[], range: TimeRange, scale: ValueScale): readonly TrendLine[] {
    const runs: { readonly state: ValueState; readonly spans: ValuedSpan[] }[] = [];
    let previous: TrendSpan | undefined;

    for (const span of spans) {
        if (hasValue(span)) {
            const run = runs.at(-1);
            const continues =
                previous !== undefined &&
                hasValue(previous) &&
                previous.state === span.state &&
                previous.to.getTime() === span.from.getTime();

            if (run !== undefined && continues) run.spans.push(span);
            else runs.push({ state: span.state, spans: [span] });
        }
        previous = span;
    }

    const x = (time: Date): string => String(timeShare(time, range));
    const y = (value: number): string => String(round((100 * (scale.max - value)) / (scale.max - scale.min)));

    /** Steps, not slopes: a value holds until the next one. */
    const steps = (run: readonly ValuedSpan[], edge: 'min' | 'max'): string =>
        run.map((span, index) => `${index === 0 ? `M${x(span.from)} ` : 'V'}${y(span[edge])}H${x(span.to)}`).join('');

    return runs.map(({ state, spans: run }) => ({
        state,
        edges: steps(run, 'max') + steps(run, 'min'),
        area: run
            .filter((span) => span.min !== span.max)
            .map((span) => `M${x(span.from)} ${y(span.max)}H${x(span.to)}V${y(span.min)}H${x(span.from)}Z`)
            .join(''),
    }));
}

/** How far a moment is from the left edge, in percent of the width. */
export function timeShare(time: Date, { from, to }: TimeRange): number {
    return round((100 * (time.getTime() - from.getTime())) / (to.getTime() - from.getTime()));
}

function hasValue(span: TrendSpan): span is ValuedSpan {
    return span.min !== null && span.max !== null;
}

/** 1, 2 or 5 times a power of ten, not below the given step. */
function roundStep(step: number): number {
    const power = 10 ** Math.floor(Math.log10(step));

    return ([1, 2, 5].find((factor) => factor * power >= step) ?? 10) * power;
}

function roundDays(length: number): number {
    return Math.ceil(length / MAX_TIME_TICKS / (24 * HOUR)) * 24 * HOUR;
}

function round(value: number): number {
    return Math.round(value * 1000) / 1000;
}
