import { nextRequest } from './next-request';

const SITUATION = {
    failures: 0,
    isHidden: false,
    everyMs: 5_000,
    limits: { firstMs: 10_000, maxMs: 30_000 },
    random: 1,
};

describe('nextRequest', () => {
    it('comes after the time of the resource, or only with an event when it has none', () => {
        expect(nextRequest('changing', SITUATION)).toEqual({ when: 'later', afterMs: 5_000 });
        expect(nextRequest('changing', { ...SITUATION, everyMs: null })).toEqual({ when: 'later', afterMs: null });
    });

    it('comes later after every failure, up to the cap, also without a time of its own', () => {
        const pauses = [1, 2, 3].map((failures) => nextRequest('failed', { ...SITUATION, failures, everyMs: null }));

        expect(pauses).toEqual([10_000, 20_000, 30_000].map((afterMs) => ({ when: 'later', afterMs })));
    });

    it.each(['changing', 'failed'] as const)('waits for the page while it is hidden: %s', (outcome) => {
        expect(nextRequest(outcome, { ...SITUATION, failures: 1, isHidden: true })).toEqual({ when: 'shown' });
    });

    it.each([false, true])('never comes for what cannot change, page hidden: %s', (isHidden) => {
        expect(nextRequest('final', { ...SITUATION, isHidden })).toEqual({ when: 'never' });
        expect(nextRequest('refused', { ...SITUATION, isHidden })).toEqual({ when: 'event' });
    });
});
