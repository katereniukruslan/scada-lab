import { lastKnownValue, tagValue, type TagReading } from './tag';

const AT = new Date('2026-12-30T10:00:00Z');

function reading(changes: Partial<TagReading> = {}): TagReading {
    return {
        name: 'WTG01.ActivePower',
        value: 1800,
        unit: 'kW',
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: AT,
        receivedTimestamp: AT,
        ...changes,
    };
}

const NEVER = { value: null, sourceTimestamp: null, receivedTimestamp: null };

describe('tagValue (ADR-0002)', () => {
    it('has a value only when it is Good: otherwise it is the last one', () => {
        expect(tagValue(reading())).toMatchObject({ quality: 'Good', value: 1800 });

        const lost = tagValue(reading({ quality: 'Bad', reason: 'CommFailure' }));

        expect(lost).toMatchObject({ quality: 'Bad', last: 1800, sourceTimestamp: AT });
        expect(lost).not.toHaveProperty('value');
        expect(lastKnownValue(lost)).toBe(1800);
    });

    it('has no last value before the first one, and it is not 0', () => {
        expect(lastKnownValue(tagValue(reading({ ...NEVER, quality: 'Bad', reason: 'NoDataYet' })))).toBeNull();
    });

    it.each<[string, Partial<TagReading>]>([
        ['I1: no value, but Good', NEVER],
        ['I1: no value, but Uncertain', { ...NEVER, quality: 'Uncertain', reason: 'DeviceStale' }],
        ['I4: a value without its time', { sourceTimestamp: null }],
        ['I4: a time without a value', { value: null, quality: 'Bad', reason: 'CommFailure' }],
        ['I7: Good with a reason', { reason: 'CommFailure' }],
        ['I7: Bad without a reason', { quality: 'Bad' }],
        ['I7: Bad without a value and a reason', { ...NEVER, quality: 'Bad' }],
    ])('refuses what contradicts itself: %s', (_case, changes) => {
        expect(() => tagValue(reading(changes))).toThrow('WTG01.ActivePower');
    });
});
