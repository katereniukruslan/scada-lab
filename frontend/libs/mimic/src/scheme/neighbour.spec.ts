import { neighbour } from './neighbour';

// Two strings of three turbines, the second one shifted.
const PLACES = [
    { id: 'a1', x: 100, y: 100 },
    { id: 'a2', x: 300, y: 100 },
    { id: 'a3', x: 500, y: 100 },
    { id: 'b1', x: 120, y: 300 },
    { id: 'b2', x: 320, y: 300 },
];
const [A1, , A3, B1] = PLACES;

describe('neighbour', () => {
    it('goes along the row to the next one, not to the closest anywhere', () => {
        expect(A1 && neighbour(PLACES, A1, [1, 0])?.id).toBe('a2');
        expect(A3 && neighbour(PLACES, A3, [-1, 0])?.id).toBe('a2');
    });

    it('changes the row even when nothing is exactly below', () => {
        expect(A1 && neighbour(PLACES, A1, [0, 1])?.id).toBe('b1');
        expect(B1 && neighbour(PLACES, B1, [0, -1])?.id).toBe('a1');
    });

    it('has nowhere to go at the edge', () => {
        expect(A1 && neighbour(PLACES, A1, [0, -1])).toBeUndefined();
        expect(A3 && neighbour(PLACES, A3, [1, 0])).toBeUndefined();
    });
});
