import { inNameOrder, tagsByName, TagValue, type TagReading } from './tag';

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

describe('TagValue (ADR-0002)', () => {
    it('TAG-9: has a value only when it is Good: otherwise it is the last one', () => {
        expect(TagValue.of(reading())).toMatchObject({ quality: 'Good', value: 1800 });

        const lost = TagValue.of(reading({ quality: 'Bad', reason: 'CommFailure' }));

        expect(lost).toMatchObject({ quality: 'Bad', last: 1800, sourceTimestamp: AT });
        expect(lost).not.toHaveProperty('value');
        expect(TagValue.lastKnown(lost)).toBe(1800);
    });

    it('has no last value before the first one, and it is not 0', () => {
        expect(TagValue.lastKnown(TagValue.of(reading({ ...NEVER, quality: 'Bad', reason: 'NoDataYet' })))).toBeNull();
    });

    it.each<[string, Partial<TagReading>]>([
        ['TAG-1, TAG-2: no value, but Good', NEVER],
        ['TAG-1: no value, but Uncertain', { ...NEVER, quality: 'Uncertain', reason: 'DeviceStale' }],
        ['TAG-3: not a number', { value: NaN }],
        ['TAG-3: infinite, and not Good', { value: Infinity, quality: 'Bad', reason: 'CommFailure' }],
        ['TAG-4: a value without its time', { sourceTimestamp: null }],
        ['TAG-4: a time without a value', { value: null, quality: 'Bad', reason: 'CommFailure' }],
        ['TAG-7: Good with a reason', { reason: 'CommFailure' }],
        ['TAG-7: Bad without a reason', { quality: 'Bad' }],
        ['TAG-7: Bad without a value and a reason', { ...NEVER, quality: 'Bad' }],
    ])('refuses what contradicts itself: %s', (_case, changes) => {
        expect(() => TagValue.of(reading(changes))).toThrow('WTG01.ActivePower');
    });
});

describe('inNameOrder', () => {
    it('gives the tags by name, in whatever order the server sent them', () => {
        const tags = ['WTG02.WindSpeed', 'WTG01.WindSpeed', 'WTG01.ActivePower'].map((name) =>
            TagValue.of(reading({ name })),
        );

        expect(inNameOrder(tagsByName(tags)).map(({ name }) => name)).toEqual([
            'WTG01.ActivePower',
            'WTG01.WindSpeed',
            'WTG02.WindSpeed',
        ]);
    });
});
