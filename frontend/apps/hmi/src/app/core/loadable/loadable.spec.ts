import { afterFailure, LOADING, mapLoadable, outdated, result, valueOr, type Loadable } from './loadable';

const EMPTY_LIST: Loadable<readonly number[]> = result([]);

describe('Loadable', () => {
    it('keeps the last value after a failure and says why it is old', () => {
        expect(afterFailure(LOADING, 'No answer.')).toEqual({ state: 'error', error: 'No answer.' });
        expect(afterFailure(EMPTY_LIST, 'No answer.')).toEqual({ state: 'stale', value: [], error: 'No answer.' });
    });

    it('starts over with a new link: a value is stale until it is confirmed, an error is forgotten', () => {
        expect(outdated(EMPTY_LIST)).toEqual({ state: 'stale', value: [], error: null });
        expect(outdated(afterFailure(LOADING, 'No answer.'))).toEqual(LOADING);
    });

    it('never takes an empty result for a missing one', () => {
        expect(valueOr(EMPTY_LIST, null)).toEqual([]);
        expect(valueOr(LOADING, null)).toBeNull();
        expect(mapLoadable(EMPTY_LIST, (list) => list.length)).toEqual(result(0));
    });

    it.each<Loadable<number>>([
        LOADING,
        { state: 'error', error: 'No answer.' },
        result(1),
        { state: 'stale', value: 1, error: null },
        { state: 'stale', value: 1, error: 'No answer.' },
    ])('changes the value and nothing else: old data never become live ($state)', (data) => {
        const expected = 'value' in data ? { ...data, value: 2 } : data;

        expect(mapLoadable(data, (value) => value + 1)).toEqual(expected);
    });
});
