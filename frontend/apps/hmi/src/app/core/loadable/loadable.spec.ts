import { Loadable } from './loadable';

const EMPTY_LIST: Loadable<readonly number[]> = Loadable.result([]);

describe('Loadable', () => {
    it('LIVE-1: an empty list is data even when stale', () => {
        const states = [
            Loadable.loading,
            Loadable.afterFailure(Loadable.loading, 'Offline'),
            EMPTY_LIST,
            Loadable.toStale(EMPTY_LIST),
        ];
        expect(states.map(Loadable.hasValue)).toEqual([false, false, true, true]);
        expect(states.map(Loadable.isCurrent)).toEqual([false, false, true, false]);
    });

    it('LIVE-1: keeps the last value after a failure and says why it is old', () => {
        expect(Loadable.afterFailure(Loadable.loading, 'No answer.')).toEqual({ state: 'error', error: 'No answer.' });
        expect(Loadable.afterFailure(EMPTY_LIST, 'No answer.')).toEqual({
            state: 'stale',
            last: [],
            error: 'No answer.',
        });
    });

    it('starts over with a new connection: a value is stale until it is confirmed, an error is forgotten', () => {
        expect(Loadable.toStale(EMPTY_LIST)).toEqual({ state: 'stale', last: [], error: null });
        expect(Loadable.toStale(Loadable.afterFailure(Loadable.loading, 'No answer.'))).toEqual(Loadable.loading);
    });

    it('never takes an empty result for a missing one', () => {
        expect(Loadable.lastKnownOr(EMPTY_LIST, null)).toEqual([]);
        expect(Loadable.lastKnownOr(Loadable.loading, null)).toBeNull();
        expect(Loadable.map(EMPTY_LIST, (list) => list.length)).toEqual(Loadable.result(0));
    });

    it.each<Loadable<number>>([
        Loadable.loading,
        { state: 'error', error: 'No answer.' },
        Loadable.result(1),
        { state: 'stale', last: 1, error: null },
        { state: 'stale', last: 1, error: 'No answer.' },
    ])('changes the value and nothing else: old data never become live ($state)', (data) => {
        const changed = Loadable.map(data, (value) => value + 1);

        expect(changed.state).toBe(data.state);
        expect(Loadable.lastKnownOr(changed, null)).toBe(Loadable.lastKnownOr(data, null) === null ? null : 2);
    });
});
