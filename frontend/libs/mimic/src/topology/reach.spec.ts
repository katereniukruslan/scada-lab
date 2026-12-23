import { reach, type Answer } from './reach';
import type { Topology } from './topology';

/** `a-b` is a link between the nodes a and b. */
function topology(...links: readonly string[]): Topology {
    const ends = links.map((id) => {
        const [from = '', to = ''] = id.split('-');

        return { id, from: { node: from }, to: { node: to } };
    });
    const ids = new Set(ends.flatMap(({ from, to }) => [from.node, to.node]));

    return { nodes: [...ids].map((id) => ({ id })), links: ends };
}

/** A rule for the named elements; the others let everything through. */
function only(answers: Readonly<Record<string, Answer>>): (id: string) => Answer {
    return (id) => answers[id] ?? 'yes';
}

describe('reach', () => {
    const feeder = topology('grid-breaker', 'breaker-busbar', 'busbar-turbine');
    const ring = topology('sub-sw1', 'sw1-sw2', 'sw2-sw3', 'sw3-sub');

    it('goes along a line, whichever way its links are written', () => {
        expect(reach(feeder, ['turbine']).nodes.get('grid')).toBe('yes');
        expect(reach(feeder, ['grid']).nodes.get('turbine')).toBe('yes');
    });

    it('stops behind an open breaker, but the breaker itself is still live', () => {
        const { nodes, links } = reach(feeder, ['grid'], { node: only({ breaker: 'no' }) });

        expect(Object.fromEntries(nodes)).toEqual({ grid: 'yes', breaker: 'yes', busbar: 'no', turbine: 'no' });
        expect(Object.fromEntries(links)).toEqual({
            'grid-breaker': 'yes',
            'breaker-busbar': 'no',
            'busbar-turbine': 'no',
        });
    });

    it('does not call the part behind a breaker dead when the position is unknown', () => {
        const { nodes, links } = reach(feeder, ['grid'], { node: only({ breaker: 'unknown' }) });

        expect(nodes.get('busbar')).toBe('unknown');
        expect(nodes.get('turbine')).toBe('unknown');
        expect(links.get('breaker-busbar')).toBe('unknown');
    });

    it('is certain of "no" behind an open breaker even when an element further on is unknown', () => {
        const { nodes } = reach(feeder, ['grid'], { node: only({ breaker: 'no', busbar: 'unknown' }) });

        expect(nodes.get('turbine')).toBe('no');
    });

    it('goes round a ring once and ends', () => {
        expect([...reach(ring, ['sub']).nodes.values()]).toEqual(['yes', 'yes', 'yes', 'yes']);
    });

    it('reaches everything the other way when a ring is cut in one place', () => {
        const { nodes } = reach(ring, ['sub'], { link: only({ 'sw1-sw2': 'no' }) });

        expect([...nodes.values()]).toEqual(['yes', 'yes', 'yes', 'yes']);
    });

    it('loses only the nodes between two cuts', () => {
        const { nodes } = reach(ring, ['sub'], { link: only({ 'sub-sw1': 'no', 'sw1-sw2': 'no' }) });

        expect(Object.fromEntries(nodes)).toEqual({ sub: 'yes', sw1: 'no', sw2: 'yes', sw3: 'yes' });
    });

    it('needs one certain path: an unknown one beside it changes nothing', () => {
        const { nodes } = reach(ring, ['sub'], { link: only({ 'sub-sw1': 'unknown' }) });

        expect(nodes.get('sw1')).toBe('yes');
    });

    it('starts from every source', () => {
        const { nodes } = reach(topology('grid-a', 'a-b', 'b-diesel'), ['grid', 'diesel'], {
            link: only({ 'a-b': 'no' }),
        });

        expect(nodes.get('a')).toBe('yes');
        expect(nodes.get('b')).toBe('yes');
    });

    it('answers "no" for everything without a source', () => {
        expect(new Set(reach(ring, []).nodes.values())).toEqual(new Set(['no']));
    });

    it('refuses a source that is not in the topology', () => {
        expect(() => reach(feeder, ['gird'])).toThrow('gird');
    });
});
