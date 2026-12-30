import type { TopologyEnd } from '../topology/topology';
import type { SchemeNode, SchemePoint } from './scheme';

export interface RailPort {
    readonly along: 'x' | 'y';
}

export type Port = SchemePoint | RailPort;

export type SymbolPorts = Readonly<Record<string, Readonly<Record<string, Port>>>>;

export interface PlacedPort {
    readonly start: SchemePoint;
    readonly end: SchemePoint;
}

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
