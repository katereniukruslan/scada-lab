import { linkLines, schemeProblems } from '@scadalab/mimic';

import { farmStates } from './farm-states';
import { FARM_SYMBOLS } from './farm-symbols';
import { FARM_SCHEME, FARM_TURBINES } from './farm.scheme';
import { turbineViews } from './turbine-view';

const PORTS = Object.fromEntries(Object.entries(FARM_SYMBOLS).map(([kind, { ports }]) => [kind, ports]));

describe('the farm on the diagram engine', () => {
    it('has a valid scheme and a state for every node of it', () => {
        const { nodes } = farmStates(turbineViews(FARM_TURBINES, []));

        expect(schemeProblems(FARM_SCHEME, PORTS)).toEqual([]);
        expect([...nodes.keys()].sort()).toEqual(FARM_SCHEME.nodes.map((node) => node.id).sort());
    });

    it('draws the lines where they were when they were written by hand', () => {
        const lines = linkLines(FARM_SCHEME, PORTS);

        expect(lines.get('grid-T1')).toEqual([
            { x: 84, y: 250 },
            { x: 160, y: 250 },
        ]);
        expect(lines.get('T1-busbar')).toEqual([
            { x: 240, y: 250 },
            { x: 320, y: 250 },
        ]);
        expect(lines.get('busbar-WTG05')).toEqual([
            { x: 320, y: 340 },
            { x: 430, y: 340 },
        ]);
        expect(lines.get('WTG03-WTG04')).toEqual([
            { x: 810, y: 120 },
            { x: 1000, y: 120 },
        ]);
    });

    it('does not call equipment normal that nobody measures', () => {
        expect(farmStates([]).nodes.get('busbar')).toMatchObject({ condition: 'unknown', label: 'Busbar 35 kV' });
    });
});
