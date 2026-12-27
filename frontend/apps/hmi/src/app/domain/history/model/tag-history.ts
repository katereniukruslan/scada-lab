/** A time during which the quality of the tag did not change. */
export interface HistorySpan {
    readonly from: Date;
    readonly to: Date;
    /** `null` when there was no value, never 0. */
    readonly min: number | null;
    readonly max: number | null;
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
    /** How far back from now. */
    readonly lengthMs: number;
}

/** The server calls a longer standstill a gap (ADR-0042). */
const STILL_COLLECTING_MS = 10_000;

/**
 * The collector writes once a second, so the last moments before "now" are always missing. That is not a gap: the range
 * ends where the collected part does.
 */
export function endAtLastCollected(history: TagHistory): TagHistory {
    const end = history.spans.at(-1)?.to;

    if (end === undefined || history.to.getTime() - end.getTime() > STILL_COLLECTING_MS) return history;

    return { ...history, to: end };
}
