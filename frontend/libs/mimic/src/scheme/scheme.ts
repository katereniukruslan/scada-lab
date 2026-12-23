// A diagram is data: the topology plus the place of every element, in viewBox units (ADR-0008, ADR-0036).
import type { TopologyLink, TopologyNode } from '../topology/topology';

export interface SchemePoint {
    readonly x: number;
    readonly y: number;
}

export interface SchemeNode extends TopologyNode, SchemePoint {
    /** Which symbol draws the node. The engine gets the symbols from outside and gives the name no meaning. */
    readonly kind: string;
    /** For symbols that stretch, such as a busbar; their middle is the place of the node. */
    readonly length?: number;
}

export interface SchemeLink extends TopologyLink {
    /** Corners between the two ends, in order from `from` to `to`. */
    readonly bends?: readonly SchemePoint[];
}

/** The room the scheme gives a symbol, centred on the place of its node. */
export interface SchemeCell {
    readonly width: number;
    readonly height: number;
}

/** Also a `Topology`: the graph functions take a scheme as it is. */
export interface Scheme {
    readonly size: { readonly width: number; readonly height: number };
    readonly nodes: readonly SchemeNode[];
    readonly links: readonly SchemeLink[];
    /** The cell of every kind of node that needs one: a symbol fills it, and only a node with a cell can be selected. */
    readonly cells?: Readonly<Record<string, SchemeCell>>;
}
