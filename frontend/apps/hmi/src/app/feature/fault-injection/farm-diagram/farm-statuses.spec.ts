import { linkLines, schemeProblems } from '@scadalab/mimic';

import { farmStatuses } from './farm-statuses';
import { FARM_SYMBOLS } from './farm-symbols';
import { FARM_SCHEME, FARM_TURBINES } from './farm.scheme';
import { turbineViews } from './turbine-view';

const PORTS = Object.fromEntries(Object.entries(FARM_SYMBOLS).map(([kind, { ports }]) => [kind, ports]));

describe('the farm on the diagram engine', () => {
    it('has a valid scheme and a status for every node of it', () => {
        const { nodes } = farmStatuses(turbineViews(FARM_TURBINES, new Map()), 'result');

        expect(schemeProblems(FARM_SCHEME, PORTS)).toEqual([]);
        expect([...nodes.keys()].sort()).toEqual(FARM_SCHEME.nodes.map((node) => node.id).sort());
    });

    it('draws the lines along the busbar and both cables', () => {
        const lines = linkLines(FARM_SCHEME, PORTS);

        expect(lines.get('grid-T1')).toEqual([
            { x: 84, y: 152 },
            { x: 160, y: 152 },
        ]);
        expect(lines.get('T1-busbar')).toEqual([
            { x: 240, y: 152 },
            { x: 320, y: 152 },
        ]);
        expect(lines.get('busbar-WTG05')).toEqual([
            { x: 320, y: 250 },
            { x: 470, y: 250 },
        ]);
        expect(lines.get('WTG03-WTG04')).toEqual([
            { x: 1030, y: 55 },
            { x: 1310, y: 55 },
        ]);
    });

    it('does not call equipment normal that nobody measures', () => {
        expect(farmStatuses([], 'result').nodes.get('busbar')).toMatchObject({
            condition: 'unknown',
            label: 'Busbar 35 kV',
        });
    });
});
