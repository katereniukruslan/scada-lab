import type { SchemePoint } from './scheme';

/** One step right, left, down or up on the screen; y grows downwards. */
export type Direction = readonly [dx: 1 | -1, dy: 0] | readonly [dx: 0, dy: 1 | -1];

/**
 * The place an arrow key leads to: the nearest one in that direction. A step aside counts twice, so the key stays in
 * its row or column while it can. `undefined` when nothing lies that way.
 */
export function neighbour<T extends SchemePoint>(
    places: readonly T[],
    from: SchemePoint,
    [dx, dy]: Direction,
): T | undefined {
    const ahead = places.flatMap((place) => {
        const [x, y] = [place.x - from.x, place.y - from.y];
        const forward = x * dx + y * dy;

        return forward > 0 ? [{ place, cost: forward + 2 * Math.abs(x * dy + y * dx) }] : [];
    });

    return ahead.sort((a, b) => a.cost - b.cost)[0]?.place;
}
