import type { HistoryPeriod } from '../../domain/history';
import { TREND_RANGE_MS, type TrendRange } from './trend-range';

interface Bounds {
    readonly from: Date;
    readonly to: Date;
}

const SHORTEST_MS = 10_000;
const LONGEST_MS = TREND_RANGE_MS['48h'];

export function trendPeriodOf(range: TrendRange, from: string | null, to: string | null): HistoryPeriod {
    const start = Date.parse(from ?? '');
    const end = Date.parse(to ?? '');

    return start < end
        ? { kind: 'fixed', from: new Date(start), to: new Date(end) }
        : { kind: 'last', lengthMs: TREND_RANGE_MS[range] };
}

export function fitPeriod({ from, to }: Bounds, now: Date): Bounds {
    const middle = (from.getTime() + to.getTime()) / 2;
    const length = Math.min(LONGEST_MS, Math.max(SHORTEST_MS, to.getTime() - from.getTime()));
    const end = Math.min(now.getTime(), Math.round(middle + length / 2));

    return { from: new Date(end - length), to: new Date(end) };
}

export function scalePeriod({ from, to }: Bounds, factor: number, now: Date): Bounds {
    const added = ((to.getTime() - from.getTime()) * (factor - 1)) / 2;

    return fitPeriod({ from: new Date(from.getTime() - added), to: new Date(to.getTime() + added) }, now);
}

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

export function stepPeriod(name: TrendStep, period: HistoryPeriod, now: Date): Bounds {
    const shown = period.kind === 'last' ? { from: new Date(now.getTime() - period.lengthMs), to: now } : period;

    return STEPS[name](shown, now);
}
