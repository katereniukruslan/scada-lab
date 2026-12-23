// Public API of the diagram engine (ADR-0036). It knows nodes, links and places, never what they mean: no tags, no
// units, no protocols.
export type { Scheme, SchemeCell, SchemeLink, SchemeNode, SchemePoint } from './scheme/scheme';
export { linkLines } from './scheme/link-lines';
export { schemeProblems } from './scheme/scheme-problems';
export type { Port, RailPort, SymbolPorts } from './scheme/symbol-ports';
export { reach, type Answer, type PassageRules, type Reach } from './topology/reach';
export type { Topology, TopologyEnd, TopologyLink, TopologyNode } from './topology/topology';
export type {
    Condition,
    LinkState,
    MimicStates,
    MimicSymbol,
    MimicSymbols,
    NodeState,
    SymbolDefinition,
} from './svg/mimic-state';
export { Mimic } from './svg/mimic/mimic.component';
