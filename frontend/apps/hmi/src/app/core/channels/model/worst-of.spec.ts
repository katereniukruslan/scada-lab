import { worstOf } from './worst-of';

describe('worstOf', () => {
    it('claims nothing while no hub is open', () => {
        expect(worstOf([])).toBeNull();
    });

    it('is the state of the only hub', () => {
        expect(worstOf(['connected'])).toBe('connected');
    });

    it('never hides a broken hub behind a healthy one', () => {
        expect(worstOf(['connected', 'reconnecting'])).toBe('reconnecting');
        expect(worstOf(['disconnected', 'connected', 'reconnecting'])).toBe('disconnected');
    });

    it('is still connecting while one hub has not connected yet', () => {
        expect(worstOf(['connected', 'connecting'])).toBe('connecting');
    });
});
