// HistorySpan in TagHistoryResponse.cs: all statistics are absent together, regardless of quality.
type HistoryStatistics =
    | { readonly min: number; readonly max: number; readonly mean: number }
    | { readonly min: null; readonly max: null; readonly mean: null };

export type HistorySpan = HistoryStatistics & {
    readonly from: Date;
    readonly to: Date;
    readonly quality: 'Good' | 'Uncertain' | 'Bad';
};

export interface TagHistory {
    readonly from: Date;
    readonly to: Date;
    readonly spans: readonly HistorySpan[];
}

export interface TagHistoryQuery {
    readonly tag: string;
    readonly period: HistoryPeriod;
}

export type HistoryPeriod =
    | { readonly kind: 'last'; readonly lengthMs: number }
    | { readonly kind: 'fixed'; readonly from: Date; readonly to: Date };

const STILL_COLLECTING_MS = 10_000;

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
