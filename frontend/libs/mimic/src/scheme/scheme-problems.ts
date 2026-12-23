import type { Scheme, SchemePoint } from './scheme';
import { placePort, type SymbolPorts } from './symbol-ports';

/**
 * What is wrong with a scheme, one sentence per problem; empty for a valid one. A scheme is written by hand, and
 * without this check a mistyped id is a line that silently is not there. `symbols` are the ones that will draw it.
 */
export function schemeProblems({ size, nodes, links, cells = {} }: Scheme, symbols: SymbolPorts): readonly string[] {
    const known = new Map(nodes.map((node) => [node.id, node]));
    const inside = ({ x, y }: SchemePoint) => x >= 0 && x <= size.width && y >= 0 && y <= size.height;

    return [
        ...repeated(nodes).map((id) => `Node "${id}" is defined more than once`),
        ...repeated(links).map((id) => `Link "${id}" is defined more than once`),
        ...nodes.filter((node) => !inside(node)).map(({ id }) => `Node "${id}" is outside the scheme`),
        ...nodes
            .filter(({ kind, x, y }) => {
                const { width, height } = cells[kind] ?? { width: 0, height: 0 };

                return (
                    inside({ x, y }) &&
                    !(
                        inside({ x: x - width / 2, y: y - height / 2 }) &&
                        inside({ x: x + width / 2, y: y + height / 2 })
                    )
                );
            })
            .map(({ id }) => `The cell of node "${id}" does not fit into the scheme`),
        ...nodes
            .filter((node) => symbols[node.kind] === undefined)
            .map(({ id, kind }) => `Node "${id}" is of kind "${kind}", which has no symbol`),
        ...links.flatMap(({ id, from, to, bends = [] }) => [
            ...[...new Set([from.node, to.node])]
                .filter((node) => !known.has(node))
                .map((node) => `Link "${id}" ends at node "${node}", which does not exist`),
            ...[from, to].flatMap((end) => {
                const node = known.get(end.node);

                // A node without a symbol is reported once, not again by each of its links.
                if (node === undefined || symbols[node.kind] === undefined) return [];
                const port = placePort(node, end, symbols);

                return typeof port === 'string' ? [`Link "${id}": ${port}`] : [];
            }),
            ...(from.node === to.node ? [`Link "${id}" connects node "${from.node}" to itself`] : []),
            ...(bends.every(inside) ? [] : [`Link "${id}" has a bend outside the scheme`]),
        ]),
    ];
}

function repeated(elements: readonly { readonly id: string }[]): readonly string[] {
    const ids = elements.map((element) => element.id);

    return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}
