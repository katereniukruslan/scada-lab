import type { HistoryPeriod } from '../../domain/history';
import { TREND_RANGE_MS, type TrendRange } from './trend-range';

interface Bounds {
    readonly from: Date;
    readonly to: Date;
}

/** A turbine is read once a second: a shorter period has a handful of values. */
const SHORTEST_MS = 10_000;
/** All the history the server keeps (ADR-0042). */
const LONGEST_MS = TREND_RANGE_MS['48h'];

/** An address may be typed by hand: two moments in the wrong order, or something else, mean the range until now. */
export function trendPeriodOf(range: TrendRange, from: string | null, to: string | null): HistoryPeriod {
    const start = Date.parse(from ?? '');
    const end = Date.parse(to ?? '');

    return start < end
        ? { kind: 'fixed', from: new Date(start), to: new Date(end) }
        : { kind: 'last', lengthMs: TREND_RANGE_MS[range] };
}

/** The nearest period that can be shown: neither too short nor too long, and not in the future. */
export function fitPeriod({ from, to }: Bounds, now: Date): Bounds {
    const middle = (from.getTime() + to.getTime()) / 2;
    const length = Math.min(LONGEST_MS, Math.max(SHORTEST_MS, to.getTime() - from.getTime()));
    const end = Math.min(now.getTime(), Math.round(middle + length / 2));

    return { from: new Date(end - length), to: new Date(end) };
}

/** The same middle, `factor` times as long. */
export function scalePeriod({ from, to }: Bounds, factor: number, now: Date): Bounds {
    const added = ((to.getTime() - from.getTime()) * (factor - 1)) / 2;

    return fitPeriod({ from: new Date(from.getTime() - added), to: new Date(to.getTime() + added) }, now);
}

/** Moved by a share of its length; a negative one goes back in time. */
export function shiftPeriod({ from, to }: Bounds, share: number, now: Date): Bounds {
    const step = (to.getTime() - from.getTime()) * share;

    return fitPeriod({ from: new Date(from.getTime() + step), to: new Date(to.getTime() + step) }, now);
}

export function isShortest({ from, to }: Bounds): boolean {
    return to.getTime() - from.getTime() <= SHORTEST_MS;
}

export function isLongest({ from, to }: Bounds): boolean {
    return to.getTime() - from.getTime() >= LONGEST_MS;
}

export type TrendStep = 'zoomIn' | 'zoomOut' | 'earlier' | 'later';

const STEPS: Record<TrendStep, (shown: Bounds, now: Date) => Bounds> = {
    zoomIn: (shown, now) => scalePeriod(shown, 0.5, now),
    zoomOut: (shown, now) => scalePeriod(shown, 2, now),
    earlier: (shown, now) => shiftPeriod(shown, -0.5, now),
    later: (shown, now) => shiftPeriod(shown, 0.5, now),
};

/** From what is on the screen: a range until now is first taken as it stands at this moment. */
export function stepPeriod(name: TrendStep, period: HistoryPeriod, now: Date): Bounds {
    const shown = period.kind === 'last' ? { from: new Date(now.getTime() - period.lengthMs), to: now } : period;

    return STEPS[name](shown, now);
}
