import type { ValueState } from '../value-display/value-display.component';

export type TrendStatistics =
    | { readonly min: number; readonly max: number; readonly mean: number }
    | { readonly min: null; readonly max: null; readonly mean: null };

export type TrendSpan = TrendStatistics & {
    readonly from: Date;
    readonly to: Date;
    readonly state: ValueState;
};
