import type { TopologyEnd } from '../topology/topology';
import type { Scheme, SchemeLink, SchemePoint } from './scheme';
import { placePort, type PlacedPort, type SymbolPorts } from './symbol-ports';

/**
 * The points of every line, by link id: the port of `from`, the bends, the port of `to`. Only the bends are written
 * by hand, so a line follows its element when the element moves.
 *
 * The scheme must be valid (`schemeProblems`); throws at the first end that has no port.
 */
export function linkLines(scheme: Scheme, symbols: SymbolPorts): ReadonlyMap<string, readonly SchemePoint[]> {
    const nodes = new Map(scheme.nodes.map((node) => [node.id, node]));

    const place = (link: SchemeLink, end: TopologyEnd): PlacedPort => {
        const node = nodes.get(end.node);
        const port = node === undefined ? `node "${end.node}" does not exist` : placePort(node, end, symbols);

        if (typeof port === 'string') throw new RangeError(`Link "${link.id}": ${port}`);

        return port;
    };

    return new Map(
        scheme.links.map((link) => [link.id, line(place(link, link.from), link.bends ?? [], place(link, link.to))]),
    );
}

/** On a rail the line joins at the place nearest to its next point, so it leaves the rail at a right angle if it can. */
function line(from: PlacedPort, bends: readonly SchemePoint[], to: PlacedPort): readonly SchemePoint[] {
    const first = nearest(from, bends[0] ?? middle(to));
    const last = nearest(to, bends.at(-1) ?? first);

    return [first, ...bends, last];
}

/** A rail runs along one axis, so the nearest point is each coordinate held between its ends. */
function nearest({ start, end }: PlacedPort, { x, y }: SchemePoint): SchemePoint {
    return { x: Math.min(end.x, Math.max(start.x, x)), y: Math.min(end.y, Math.max(start.y, y)) };
}

function middle({ start, end }: PlacedPort): SchemePoint {
    return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}
