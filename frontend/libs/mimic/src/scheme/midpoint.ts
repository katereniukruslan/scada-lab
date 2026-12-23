import type { SchemePoint } from './scheme';

export interface LineMiddle extends SchemePoint {
    /** Which way the line mostly runs there: a mark across it and a text beside it depend on this. */
    readonly along: 'x' | 'y';
}

/** The point halfway along a line, measured along its bends. The line must have at least one point. */
export function midpoint(points: readonly SchemePoint[]): LineMiddle {
    const segments = points.slice(1).map((end, index) => {
        const start = points[index] ?? end;

        return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
    });
    let left = segments.reduce((sum, { length }) => sum + length, 0) / 2;

    for (const { start, end, length } of segments) {
        if (length > 0 && left <= length) {
            const part = left / length;

            const [dx, dy] = [end.x - start.x, end.y - start.y];

            return {
                x: start.x + dx * part,
                y: start.y + dy * part,
                along: Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y',
            };
        }
        left -= length;
    }
    const only = points[0];

    if (only === undefined) throw new RangeError('A line needs at least one point');

    return { ...only, along: 'x' };
}
