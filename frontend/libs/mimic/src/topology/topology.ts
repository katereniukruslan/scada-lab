export interface TopologyNode {
    readonly id: string;
}

export interface TopologyEnd {
    readonly node: string;
    readonly port?: string;
}

export interface TopologyLink {
    readonly id: string;
    readonly from: TopologyEnd;
    readonly to: TopologyEnd;
}

export interface Topology {
    readonly nodes: readonly TopologyNode[];
    readonly links: readonly TopologyLink[];
}
