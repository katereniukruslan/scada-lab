import type { TopologyLink, TopologyNode } from '../topology/topology';

export interface SchemePoint {
    readonly x: number;
    readonly y: number;
}

export interface SchemeNode extends TopologyNode, SchemePoint {
    readonly kind: string;
    readonly length?: number;
}

export interface SchemeLink extends TopologyLink {
    readonly bends?: readonly SchemePoint[];
}

export interface SchemeCell {
    readonly width: number;
    readonly height: number;
}

export interface Scheme {
    readonly size: { readonly width: number; readonly height: number };
    readonly nodes: readonly SchemeNode[];
    readonly links: readonly SchemeLink[];
    readonly cells?: Readonly<Record<string, SchemeCell>>;
}
