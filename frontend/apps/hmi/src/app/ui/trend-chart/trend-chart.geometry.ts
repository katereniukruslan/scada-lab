import type { ValueState } from '../value-display/value-display.component';

/** A time during which the quality did not change, with the lowest and the highest value: equal when it was one value. */
export interface TrendSpan {
    readonly from: Date;
    readonly to: Date;
    /** `null` when there was no value, never 0. */
    readonly min: number | null;
    readonly max: number | null;
    readonly state: ValueState;
}

export interface TimeRange {
    readonly from: Date;
    readonly to: Date;
}

export interface ValueScale {
    readonly min: number;
    readonly max: number;
    readonly ticks: readonly number[];
}

/** A stretch of time that needs a mark of its own, in percent of the width. */
export interface TrendZone {
    readonly kind: Exclude<ValueState, 'reliable'> | 'gap';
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

/** Round moments of UTC inside the range. */
export function timeTicks({ from, to }: TimeRange): readonly Date[] {
    const length = to.getTime() - from.getTime();
    const step = TIME_STEPS.find((candidate) => length / candidate <= MAX_TIME_TICKS) ?? roundDays(length);
    const ticks: Date[] = [];

    for (let time = Math.ceil(from.getTime() / step) * step; time <= to.getTime(); time += step) {
        ticks.push(new Date(time));
    }

    return ticks;
}

/** Where the line cannot be trusted, and where nobody was collecting. */
export function trendZones(spans: readonly TrendSpan[], range: TimeRange): readonly TrendZone[] {
    const zones: TrendZone[] = [];
    let covered = range.from;

    const add = (kind: TrendZone['kind'], from: Date, to: Date): void => {
        const left = timeShare(from, range);
        zones.push({ kind, left, width: round(timeShare(to, range) - left) });
    };

    for (const span of spans) {
        if (span.from > covered) add('gap', covered, span.from);
        if (span.state !== 'reliable') add(span.state, span.from, span.to);
        covered = span.to;
    }

    if (covered < range.to) add('gap', covered, range.to);

    return zones;
}

/** The line breaks at a gap, at a missing value and where the quality changes. */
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
