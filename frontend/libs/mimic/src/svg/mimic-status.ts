import type { Answer } from '../topology/reach';

export type Condition = 'normal' | 'warning' | 'critical' | 'affected' | 'unknown';

/** A part of the level, 0 to 1. */
export interface LevelZone {
    readonly kind: 'below' | 'normal' | 'warning' | 'critical';
    readonly from: number;
    readonly to: number;
    /** The level has reached a zone of deviation. */
    readonly active?: boolean;
}

export interface NodeStatus {
    readonly condition: Condition;
    readonly lines: readonly string[];
    readonly level: number | null;
    readonly zones?: readonly LevelZone[];
    readonly label: string;
}

export interface LinkStatus {
    readonly condition: Condition;
    readonly reached: Answer;
    readonly passes: Answer;
    readonly caption?: string;
    readonly label: string;
}

export interface MimicStatuses {
    readonly nodes: ReadonlyMap<string, NodeStatus>;
    readonly links?: ReadonlyMap<string, LinkStatus>;
}
