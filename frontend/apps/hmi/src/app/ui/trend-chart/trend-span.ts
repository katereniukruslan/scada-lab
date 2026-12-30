import type { ValueState } from '../value-display/value-display.component';

export interface TrendSpan {
    readonly from: Date;
    readonly to: Date;
    readonly min: number | null;
    readonly max: number | null;
    readonly mean: number | null;
    readonly state: ValueState;
}
