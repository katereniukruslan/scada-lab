import type { ValueState } from '../value-display/value-display.component';

/**
 * What the chart draws: a stretch of time in one state, with the lowest and the highest value, equal when it was one
 * value. The contract with the consumers, apart from how it is drawn: another drawing keeps this file.
 */
export interface TrendSpan {
    readonly from: Date;
    readonly to: Date;
    /** `null` when there was no value, never 0. */
    readonly min: number | null;
    readonly max: number | null;
    readonly state: ValueState;
}
