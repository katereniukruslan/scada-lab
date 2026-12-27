import { afterFailure, LOADING, mapLoadable, outdated, result, valueOr, type Loadable } from './loadable';

const EMPTY: Loadable<readonly number[]> = result([]);

describe('Loadable', () => {
    it('keeps the last value after a failure and says why it is old', () => {
        expect(afterFailure(LOADING, 'No answer.')).toEqual({ state: 'error', error: 'No answer.' });
        expect(afterFailure(EMPTY, 'No answer.')).toEqual({ state: 'stale', value: [], error: 'No answer.' });
    });

    it('starts over with a new link: a value is stale until it is confirmed, an error is forgotten', () => {
        expect(outdated(EMPTY)).toEqual({ state: 'stale', value: [], error: null });
        expect(outdated(afterFailure(LOADING, 'No answer.'))).toEqual(LOADING);
    });

    it('never takes an empty result for a missing one', () => {
        expect(valueOr(EMPTY, null)).toEqual([]);
        expect(valueOr(LOADING, null)).toBeNull();
        expect(mapLoadable(EMPTY, (list) => list.length)).toEqual(result(0));
    });
});
