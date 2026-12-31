import type { HistoryPeriod } from '../../domain/history';
import { TREND_RANGE_MS, type TrendRange } from './trend-range';

interface Bounds {
    readonly from: Date;
    readonly to: Date;
}

const SHORTEST_MS = 10_000;
const LONGEST_MS = TREND_RANGE_MS['48h'];

function fit({ from, to }: Bounds, now: Date): Bounds {
    const middle = (from.getTime() + to.getTime()) / 2;
    const length = Math.min(LONGEST_MS, Math.max(SHORTEST_MS, to.getTime() - from.getTime()));
    const end = Math.min(now.getTime(), Math.round(middle + length / 2));

    return { from: new Date(end - length), to: new Date(end) };
}

/** The address may hold any two moments: they get the same limits as a period chosen on the screen. */
function of(range: TrendRange, from: string | null, to: string | null, now: Date): HistoryPeriod {
    const start = Date.parse(from ?? '');
    const end = Date.parse(to ?? '');

    return start < end
        ? { kind: 'fixed', ...fit({ from: new Date(start), to: new Date(end) }, now) }
        : { kind: 'last', lengthMs: TREND_RANGE_MS[range] };
}

function scale({ from, to }: Bounds, factor: number, now: Date): Bounds {
    const added = ((to.getTime() - from.getTime()) * (factor - 1)) / 2;

    return fit({ from: new Date(from.getTime() - added), to: new Date(to.getTime() + added) }, now);
}

function shift({ from, to }: Bounds, share: number, now: Date): Bounds {
    const moved = (to.getTime() - from.getTime()) * share;

    return fit({ from: new Date(from.getTime() + moved), to: new Date(to.getTime() + moved) }, now);
}

function isShortest({ from, to }: Bounds): boolean {
    return to.getTime() - from.getTime() <= SHORTEST_MS;
}

function isLongest({ from, to }: Bounds): boolean {
    return to.getTime() - from.getTime() >= LONGEST_MS;
}

export type TrendStep = 'zoomIn' | 'zoomOut' | 'earlier' | 'later';

const STEPS: Record<TrendStep, (shown: Bounds, now: Date) => Bounds> = {
    zoomIn: (shown, now) => scale(shown, 0.5, now),
    zoomOut: (shown, now) => scale(shown, 2, now),
    earlier: (shown, now) => shift(shown, -0.5, now),
    later: (shown, now) => shift(shown, 0.5, now),
};

function step(name: TrendStep, period: HistoryPeriod, now: Date): Bounds {
    const shown = period.kind === 'last' ? { from: new Date(now.getTime() - period.lengthMs), to: now } : period;

    return STEPS[name](shown, now);
}

export const trendPeriod = { of, fit, step, isShortest, isLongest };
