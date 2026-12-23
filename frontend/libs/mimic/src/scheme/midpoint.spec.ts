import { midpoint } from './midpoint';

describe('midpoint', () => {
    it('is measured along the bends, not between the ends', () => {
        const points = [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 20 },
        ];

        expect(midpoint(points)).toEqual({ x: 60, y: 0, along: 'x' });
    });

    it('says when the line runs up or down there', () => {
        const points = [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 80 },
        ];

        expect(midpoint(points)).toEqual({ x: 10, y: 35, along: 'y' });
    });

    it('is the point itself when the line has no length', () => {
        const point = { x: 5, y: 7 };

        expect(midpoint([point, point])).toMatchObject(point);
    });
});
