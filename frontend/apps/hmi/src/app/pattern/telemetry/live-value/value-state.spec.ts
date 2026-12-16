import { toValueState } from './value-state';

describe('toValueState', () => {
    it.each([
        ['Good', 'reliable'],
        ['Uncertain', 'questionable'],
        ['Bad', 'unreliable'],
    ] as const)('%s → %s (ADR-0002)', (quality, expected) => {
        expect(toValueState(quality)).toBe(expected);
    });
});
