import type { TopologyEnd } from '../topology/topology';
import type { SchemeNode, SchemePoint } from './scheme';

/** The whole length of the node (`SchemeNode.length`), centred on its place: a line may join a busbar anywhere. */
export interface RailPort {
    readonly along: 'x' | 'y';
}

/** Where a line joins a symbol: a point relative to the place of the node, or a rail. */
export type Port = SchemePoint | RailPort;

/** The ports of every kind of symbol: kind → name of the port → where it is. */
export type SymbolPorts = Readonly<Record<string, Readonly<Record<string, Port>>>>;

/** A port of a node in scheme coordinates. The two corners are the same point unless the port is a rail. */
export interface PlacedPort {
    readonly start: SchemePoint;
    readonly end: SchemePoint;
}

/**
 * The port an end of a link means, or a sentence that says why there is none. The name may be left out when the
 * symbol has only one port.
 */
export function placePort(node: SchemeNode, { port: name }: TopologyEnd, symbols: SymbolPorts): PlacedPort | string {
    const ports = symbols[node.kind];

    if (ports === undefined) return `node "${node.id}" is of kind "${node.kind}", which has no symbol`;

    const names = Object.keys(ports);
    const chosen = name ?? (names.length === 1 ? names[0] : undefined);

    if (chosen === undefined) return `node "${node.id}" needs a port name, one of: ${names.join(', ')}`;

    const port = ports[chosen];

    if (port === undefined) return `node "${node.id}" has no port "${chosen}", only: ${names.join(', ')}`;
    if (!('along' in port)) {
        const point = { x: node.x + port.x, y: node.y + port.y };

        return { start: point, end: point };
    }
    if (node.length === undefined) return `node "${node.id}" needs a length: its port "${chosen}" is a rail`;

    const half = node.length / 2;
    const [dx, dy] = port.along === 'x' ? [half, 0] : [0, half];

    return { start: { x: node.x - dx, y: node.y - dy }, end: { x: node.x + dx, y: node.y + dy } };
}
