import { reach } from '../topology/reach';
import type { Scheme } from './scheme';
import { schemeProblems } from './scheme-problems';
import type { SymbolPorts } from './symbol-ports';

const SYMBOLS: SymbolPorts = {
    switch: { eth1: { x: -20, y: 0 }, eth2: { x: 20, y: 0 } },
    busbar: { rail: { along: 'x' } },
};

const RING: Scheme = {
    size: { width: 600, height: 300 },
    nodes: [
        { id: 'sw01', kind: 'switch', x: 100, y: 80 },
        { id: 'sw02', kind: 'switch', x: 300, y: 80 },
    ],
    links: [
        { id: 'direct', from: { node: 'sw01', port: 'eth2' }, to: { node: 'sw02', port: 'eth1' } },
        {
            id: 'around',
            from: { node: 'sw01', port: 'eth1' },
            to: { node: 'sw02', port: 'eth2' },
            bends: [
                { x: 100, y: 200 },
                { x: 300, y: 200 },
            ],
        },
    ],
};

describe('schemeProblems', () => {
    it('finds nothing wrong with a valid scheme, two links between the same nodes included', () => {
        expect(schemeProblems(RING, SYMBOLS)).toEqual([]);
    });

    it('names the link and the node that does not exist', () => {
        const links = [{ id: 'l1', from: { node: 'sw01', port: 'eth1' }, to: { node: 'sw20' } }];

        expect(schemeProblems({ ...RING, links }, SYMBOLS)).toEqual([
            'Link "l1" ends at node "sw20", which does not exist',
        ]);
    });

    it('names an id used twice once', () => {
        const node = { id: 'sw01', kind: 'switch', x: 0, y: 0 };

        expect(schemeProblems({ ...RING, nodes: [...RING.nodes, node, node] }, SYMBOLS)).toEqual([
            'Node "sw01" is defined more than once',
        ]);
        expect(schemeProblems({ ...RING, links: [...RING.links, ...RING.links.slice(0, 1)] }, SYMBOLS)).toEqual([
            'Link "direct" is defined more than once',
        ]);
    });

    it('finds a link from a node to itself', () => {
        const links = [{ id: 'l1', from: { node: 'sw01', port: 'eth1' }, to: { node: 'sw01', port: 'eth2' } }];

        expect(schemeProblems({ ...RING, links }, SYMBOLS)).toEqual(['Link "l1" connects node "sw01" to itself']);
    });

    it('finds a cell that sticks out: its frame would be cut off', () => {
        const cells = { switch: { width: 220, height: 40 } };

        expect(schemeProblems({ ...RING, cells }, SYMBOLS)).toEqual([
            'The cell of node "sw01" does not fit into the scheme',
        ]);
    });

    it('names a node without a symbol once, not again for each of its links', () => {
        expect(schemeProblems(RING, {})).toEqual([
            'Node "sw01" is of kind "switch", which has no symbol',
            'Node "sw02" is of kind "switch", which has no symbol',
        ]);
    });

    it('names a port that is missing, not chosen, or a rail without a length', () => {
        const nodes = [...RING.nodes, { id: 'bus', kind: 'busbar', x: 200, y: 250 }];
        const links = [
            { id: 'l1', from: { node: 'sw01', port: 'eth9' }, to: { node: 'sw02' } },
            { id: 'l2', from: { node: 'sw01', port: 'eth1' }, to: { node: 'bus' } },
        ];

        expect(schemeProblems({ ...RING, nodes, links }, SYMBOLS)).toEqual([
            'Link "l1": node "sw01" has no port "eth9", only: eth1, eth2',
            'Link "l1": node "sw02" needs a port name, one of: eth1, eth2',
            'Link "l2": node "bus" needs a length: its port "rail" is a rail',
        ]);
    });

    it('finds nodes and bends nobody would see', () => {
        expect(schemeProblems({ ...RING, size: { width: 600, height: 100 } }, SYMBOLS)).toEqual([
            'Link "around" has a bend outside the scheme',
        ]);
        expect(schemeProblems({ ...RING, size: { width: 200, height: 300 }, links: [] }, SYMBOLS)).toEqual([
            'Node "sw02" is outside the scheme',
        ]);
    });
});

describe('a scheme as a topology', () => {
    it('goes to the graph functions as it is', () => {
        expect(reach(RING, ['sw01']).nodes.get('sw02')).toBe('yes');
    });
});
