import { afterFailure, lastKnownOr, LOADING, mapLoadable, result, toStale, type Loadable } from './loadable';

const EMPTY_LIST: Loadable<readonly number[]> = result([]);

describe('Loadable', () => {
    it('LIVE-1: keeps the last value after a failure and says why it is old', () => {
        expect(afterFailure(LOADING, 'No answer.')).toEqual({ state: 'error', error: 'No answer.' });
        expect(afterFailure(EMPTY_LIST, 'No answer.')).toEqual({ state: 'stale', last: [], error: 'No answer.' });
    });

    it('starts over with a new connection: a value is stale until it is confirmed, an error is forgotten', () => {
        expect(toStale(EMPTY_LIST)).toEqual({ state: 'stale', last: [], error: null });
        expect(toStale(afterFailure(LOADING, 'No answer.'))).toEqual(LOADING);
    });

    it('never takes an empty result for a missing one', () => {
        expect(lastKnownOr(EMPTY_LIST, null)).toEqual([]);
        expect(lastKnownOr(LOADING, null)).toBeNull();
        expect(mapLoadable(EMPTY_LIST, (list) => list.length)).toEqual(result(0));
    });

    it.each<Loadable<number>>([
        LOADING,
        { state: 'error', error: 'No answer.' },
        result(1),
        { state: 'stale', last: 1, error: null },
        { state: 'stale', last: 1, error: 'No answer.' },
    ])('changes the value and nothing else: old data never become live ($state)', (data) => {
        const changed = mapLoadable(data, (value) => value + 1);

        expect(changed.state).toBe(data.state);
        expect(lastKnownOr(changed, null)).toBe(lastKnownOr(data, null) === null ? null : 2);
    });
});
