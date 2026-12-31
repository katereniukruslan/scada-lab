import { retryDelayMs, type RetryLimits } from '../retry';

/** What an answer means for the next request: `final` can never change, `refused` will not get better with time. */
export type Outcome = 'changing' | 'final' | 'failed' | 'refused';

export type NextRequest =
    | { readonly when: 'never' }
    | { readonly when: 'event' }
    | { readonly when: 'shown' }
    /** An event or a page that is shown again ends the pause early. `null`: only they do. */
    | { readonly when: 'later'; readonly afterMs: number | null };

interface Situation {
    /** How many requests in a row have failed, the last one included. */
    readonly failures: number;
    readonly isHidden: boolean;
    readonly everyMs: number | null;
    readonly limits: RetryLimits;
    readonly random: number;
}

export function nextRequest(outcome: Outcome, situation: Situation): NextRequest {
    const { failures, isHidden, everyMs, limits, random } = situation;

    switch (outcome) {
        case 'final':
            return { when: 'never' };
        case 'refused':
            return { when: 'event' };
        case 'changing':
            return isHidden ? { when: 'shown' } : { when: 'later', afterMs: everyMs };
        case 'failed':
            return isHidden
                ? { when: 'shown' }
                : { when: 'later', afterMs: retryDelayMs(failures - 1, limits, random) };
    }
}
