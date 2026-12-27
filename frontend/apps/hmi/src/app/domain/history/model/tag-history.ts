/** A time during which the quality of the tag did not change. */
export interface HistorySpan {
    readonly from: Date;
    readonly to: Date;
    /** `null` when there was no value, never 0. */
    readonly min: number | null;
    readonly max: number | null;
    /** By time: a value weighs as much as it held. */
    readonly mean: number | null;
    readonly quality: 'Good' | 'Uncertain' | 'Bad';
}

/** Where no span is, nobody was collecting. */
export interface TagHistory {
    readonly from: Date;
    readonly to: Date;
    readonly spans: readonly HistorySpan[];
}

export interface TagHistoryQuery {
    readonly tag: string;
    readonly period: HistoryPeriod;
}

/** Until now, moving on with it, or between two moments. */
export type HistoryPeriod =
    | { readonly kind: 'last'; readonly lengthMs: number }
    | { readonly kind: 'fixed'; readonly from: Date; readonly to: Date };

/** The server calls a longer standstill a gap (ADR-0042). */
const STILL_COLLECTING_MS = 10_000;

/** Whether the history of the period can still grow. The past does not change (ADR-0042). */
export function mayGrow(period: HistoryPeriod, now: Date): boolean {
    return period.kind === 'last' || now.getTime() - period.to.getTime() < STILL_COLLECTING_MS;
}

/**
 * The collector writes once a second, so the last moments before "now" are always missing. That is not a gap: the range
 * ends where the collected part does.
 */
export function endAtLastCollected(history: TagHistory): TagHistory {
    const end = history.spans.at(-1)?.to;

    if (end === undefined || history.to.getTime() - end.getTime() > STILL_COLLECTING_MS) return history;

    return { ...history, to: end };
}
