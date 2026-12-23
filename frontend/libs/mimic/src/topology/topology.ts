// What is connected to what: the graph under every diagram (ADR-0036). No coordinates and no live state.

export interface TopologyNode {
    readonly id: string;
}

export interface TopologyEnd {
    readonly node: string;
    /** Which connection point of the node, for nodes that have several: `eth2` of a network switch. */
    readonly port?: string;
}

/** A link has two ends and no direction: power and frames may go either way. */
export interface TopologyLink {
    readonly id: string;
    readonly from: TopologyEnd;
    readonly to: TopologyEnd;
}

export interface Topology {
    readonly nodes: readonly TopologyNode[];
    readonly links: readonly TopologyLink[];
}
