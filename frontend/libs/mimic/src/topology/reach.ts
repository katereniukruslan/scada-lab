import type { Topology, TopologyLink } from './topology';

/** `unknown` is an answer of its own: a switch whose position nobody knows is neither open nor closed. */
export type Answer = 'yes' | 'no' | 'unknown';

/** Whether something gets through an element, by its id. An element without a rule lets everything through. */
export interface PassageRules {
    readonly node?: (id: string) => Answer;
    readonly link?: (id: string) => Answer;
}

/**
 * Whether something from the sources arrives at an element, by its id. An element that lets nothing through is still
 * reached itself: the near side of an open breaker is live.
 */
export interface Reach {
    readonly nodes: ReadonlyMap<string, Answer>;
    readonly links: ReadonlyMap<string, Answer>;
}

/**
 * What the sources reach: `yes` over a path where every element certainly lets through, `unknown` when every path
 * there depends on an element in an unknown state, `no` when there is no path at all.
 *
 * The topology must be valid (`schemeProblems`). Throws when a source is not in it: a mistyped source would show the
 * whole plant as cut off.
 */
export function reach(topology: Topology, sources: readonly string[], rules: PassageRules = {}): Reach {
    const known = new Set(topology.nodes.map((node) => node.id));
    const missing = sources.filter((source) => !known.has(source));

    if (missing.length > 0) {
        throw new RangeError(`Sources are not in the topology: ${missing.join(', ')}`);
    }
    const linksOf = linksByNode(topology);
    const certain = flood(linksOf, sources, rules, (answer) => answer === 'yes');
    const possible = flood(linksOf, sources, rules, (answer) => answer !== 'no');

    const answers = (elements: readonly { readonly id: string }[], kind: 'nodes' | 'links') =>
        new Map(
            elements.map(({ id }): [string, Answer] => [
                id,
                certain[kind].has(id) ? 'yes' : possible[kind].has(id) ? 'unknown' : 'no',
            ]),
        );

    return { nodes: answers(topology.nodes, 'nodes'), links: answers(topology.links, 'links') };
}

function linksByNode({ links }: Topology): ReadonlyMap<string, readonly TopologyLink[]> {
    const byNode = new Map<string, TopologyLink[]>();

    for (const link of links) {
        for (const { node } of [link.from, link.to]) {
            const known = byNode.get(node);

            if (known === undefined) byNode.set(node, [link]);
            else known.push(link);
        }
    }

    return byNode;
}

/** Breadth-first search. Each node is entered once, so a ring does not loop. */
function flood(
    linksOf: ReadonlyMap<string, readonly TopologyLink[]>,
    sources: readonly string[],
    rules: PassageRules,
    passes: (answer: Answer) => boolean,
): { readonly nodes: ReadonlySet<string>; readonly links: ReadonlySet<string> } {
    const nodes = new Set(sources);
    const links = new Set<string>();

    // A Set iterates over the members added during the loop too: it is the queue and the visited list in one.
    for (const node of nodes) {
        if (!passes(rules.node?.(node) ?? 'yes')) continue;

        for (const link of linksOf.get(node) ?? []) {
            links.add(link.id);

            if (passes(rules.link?.(link.id) ?? 'yes')) {
                nodes.add(link.from.node === node ? link.to.node : link.from.node);
            }
        }
    }

    return { nodes, links };
}
