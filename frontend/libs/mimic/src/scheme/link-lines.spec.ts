import { linkLines } from './link-lines';
import type { Scheme, SchemeLink, SchemeNode } from './scheme';
import type { SymbolPorts } from './symbol-ports';

const SYMBOLS: SymbolPorts = {
    grid: { out: { x: 24, y: 0 } },
    transformer: { high: { x: -40, y: 0 }, low: { x: 40, y: 0 } },
    busbar: { rail: { along: 'y' } },
    turbine: { tap: { x: 0, y: 0 } },
};

// The left part of the wind farm diagram, as it was drawn by coordinates.
const GRID: SchemeNode = { id: 'grid', kind: 'grid', x: 60, y: 250 };
const T1: SchemeNode = { id: 't1', kind: 'transformer', x: 200, y: 250 };
const BUSBAR: SchemeNode = { id: 'busbar', kind: 'busbar', x: 320, y: 250, length: 340 };
const WTG01: SchemeNode = { id: 'WTG01', kind: 'turbine', x: 430, y: 120 };

function lineOf(nodes: readonly SchemeNode[], link: Omit<SchemeLink, 'id'>, symbols = SYMBOLS) {
    const scheme: Scheme = { size: { width: 1130, height: 500 }, nodes, links: [{ id: 'l1', ...link }] };

    return linkLines(scheme, symbols).get('l1');
}

describe('linkLines', () => {
    it('joins the ports, not the centres', () => {
        expect(lineOf([GRID, T1], { from: { node: 'grid' }, to: { node: 't1', port: 'high' } })).toEqual([
            { x: 84, y: 250 },
            { x: 160, y: 250 },
        ]);
    });

    it('follows an element that moves', () => {
        const link = { from: { node: 'grid' }, to: { node: 't1', port: 'high' } };

        expect(lineOf([GRID, { ...T1, x: 230, y: 300 }], link)?.at(-1)).toEqual({ x: 190, y: 300 });
    });

    it('leaves a busbar level with the element, not from its middle', () => {
        expect(lineOf([BUSBAR, WTG01], { from: { node: 'busbar' }, to: { node: 'WTG01' } })).toEqual([
            { x: 320, y: 120 },
            { x: 430, y: 120 },
        ]);
    });

    it('stays on the busbar when the element is past its end', () => {
        const link = { from: { node: 'WTG01' }, to: { node: 'busbar' } };

        expect(lineOf([BUSBAR, { ...WTG01, y: 20 }], link)?.at(-1)).toEqual({ x: 320, y: 80 });
    });

    it('goes through the bends in order, and joins a busbar level with the nearest one', () => {
        const bends = [
            { x: 380, y: 400 },
            { x: 430, y: 400 },
        ];

        expect(lineOf([BUSBAR, WTG01], { from: { node: 'busbar' }, bends, to: { node: 'WTG01' } })).toEqual([
            { x: 320, y: 400 },
            { x: 380, y: 400 },
            { x: 430, y: 400 },
            { x: 430, y: 120 },
        ]);
    });

    it('joins two busbars of different length by a level line', () => {
        const second: SchemeNode = { id: 'busbar-2', kind: 'busbar', x: 600, y: 150, length: 100 };

        expect(lineOf([BUSBAR, second], { from: { node: 'busbar' }, to: { node: 'busbar-2' } })).toEqual([
            { x: 320, y: 150 },
            { x: 600, y: 150 },
        ]);
    });

    it('says which link has no port instead of drawing it somewhere', () => {
        expect(() => lineOf([GRID, T1], { from: { node: 'grid' }, to: { node: 't1' } })).toThrow(
            'Link "l1": node "t1" needs a port name, one of: high, low',
        );
    });
});
