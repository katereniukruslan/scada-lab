import type { TopologyEnd } from '../topology/topology';
import type { Scheme, SchemeLink, SchemePoint } from './scheme';
import { placePort, type PlacedPort, type SymbolPorts } from './symbol-ports';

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

function line(from: PlacedPort, bends: readonly SchemePoint[], to: PlacedPort): readonly SchemePoint[] {
    const first = nearest(from, bends[0] ?? middle(to));
    const last = nearest(to, bends.at(-1) ?? first);

    return [first, ...bends, last];
}

function nearest({ start, end }: PlacedPort, { x, y }: SchemePoint): SchemePoint {
    return { x: Math.min(end.x, Math.max(start.x, x)), y: Math.min(end.y, Math.max(start.y, y)) };
}

function middle({ start, end }: PlacedPort): SchemePoint {
    return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}
