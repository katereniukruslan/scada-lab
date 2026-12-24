import { RING_LINKS, ringStatuses, type RingLink } from './ring';

/** The nodes that are not simply reached, with the reason in words. */
function trouble(cut: readonly RingLink[], unknown: readonly RingLink[] = []) {
    const { nodes } = ringStatuses(new Set(cut), new Set(unknown));

    return Object.fromEntries([...nodes].flatMap(([id, { lines }]) => (lines.length === 0 ? [] : [[id, lines[0]]])));
}

describe('the ring of the Gallery', () => {
    it('reaches every turbine with the standby port closed', () => {
        expect(trouble([])).toEqual({});
        expect(ringStatuses(new Set(), new Set()).links?.get('sw02-sw03')).toMatchObject({
            passes: 'no',
            condition: 'normal',
        });
    });

    it('loses nothing after one cut: the standby port opens', () => {
        for (const cut of RING_LINKS) {
            expect(trouble([cut])).toEqual({});
        }
    });

    it('loses the turbines between two cuts', () => {
        expect(trouble(['sub-sw01', 'sw01-sw02'])).toEqual({ sw01: 'No path', WTG01: 'No path' });
    });

    it('colours only the cause: what is behind it is affected', () => {
        const { nodes, links } = ringStatuses(new Set(), new Set(['sw04-sub']));
        const coloured = [...nodes, ...(links ?? [])].filter(([, { condition }]) => condition === 'warning');

        expect(coloured.map(([id]) => id)).toEqual(['sw04-sub']);
        expect(nodes.get('WTG03')?.condition).toBe('affected');
        expect(links?.get('sw03-sw04')?.condition).toBe('affected');
    });

    it('does not call the part behind an unknown link lost', () => {
        expect(trouble([], ['sw04-sub'])).toEqual({
            sw03: 'Path unknown',
            sw04: 'Path unknown',
            WTG03: 'Path unknown',
            WTG04: 'Path unknown',
        });
    });
});
