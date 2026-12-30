// Table of examples for the hub message parser, agreed before the code (step F2a). Row numbers match the table.
import { parseTagsChanged } from './tag.schema';

/** A valid TagsChanged argument as the server sends it; each test changes one thing. */
function message(tag: Record<string, unknown> = {}, rest: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        previous: 10,
        sequence: 12,
        changes: [
            {
                name: 'WTG01.ActivePower',
                value: 964.3673706054688,
                unit: 'kW',
                source: 'WTG01',
                quality: 'Good',
                reason: 'None',
                sourceTimestamp: '2026-12-14T11:53:53.2706636+00:00',
                receivedTimestamp: '2026-12-14T11:53:53.2706636+00:00',
                ...tag,
            },
        ],
        ...rest,
    };
}

function expectError(input: unknown, field: string): void {
    const result = parseTagsChanged(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
        expect(result.error).toContain(field);
    }
}

describe('parseTagsChanged', () => {
    it('1: a valid message becomes changes with dates', () => {
        const result = parseTagsChanged(message());

        expect(result).toEqual({
            ok: true,
            value: {
                previous: 10,
                sequence: 12,
                changes: [
                    {
                        name: 'WTG01.ActivePower',
                        value: 964.3673706054688,
                        unit: 'kW',
                        source: 'WTG01',
                        quality: 'Good',
                        reason: 'None',
                        sourceTimestamp: new Date('2026-12-14T11:53:53.270Z'),
                        receivedTimestamp: new Date('2026-12-14T11:53:53.270Z'),
                    },
                ],
            },
        });
    });

    it('2: no value yet stays null, never 0', () => {
        const result = parseTagsChanged(
            message({
                value: null,
                quality: 'Bad',
                reason: 'NoDataYet',
                sourceTimestamp: null,
                receivedTimestamp: null,
            }),
        );

        expect(result.ok && result.value.changes[0]).toMatchObject({
            last: null,
            sourceTimestamp: null,
            receivedTimestamp: null,
        });
    });

    it('3: a lost connection keeps the last value, marked Bad', () => {
        const result = parseTagsChanged(message({ value: 470.9, quality: 'Bad', reason: 'CommFailure' }));

        expect(result.ok && result.value.changes[0]).toMatchObject({
            last: 470.9,
            quality: 'Bad',
            reason: 'CommFailure',
        });
    });

    it('4: an unknown quality is an error, not a default', () => {
        expectError(message({ quality: 'Excellent' }), 'changes.0.quality');
    });

    it('5: an unknown reason is an error', () => {
        expectError(message({ reason: 'Overheat' }), 'changes.0.reason');
    });

    it('6: a number sent as a string is an error', () => {
        expectError(message({ value: '12.5' }), 'changes.0.value');
    });

    it.each([
        ['missing', undefined],
        ['fractional', 12.5],
        ['negative', -1],
    ])('7: a %s sequence or previous is an error', (_case, value) => {
        expectError(message({}, { sequence: value }), 'sequence');
        expectError(message({}, { previous: value }), 'previous');
    });

    it('8: a timestamp that is not a date is an error', () => {
        expectError(message({ sourceTimestamp: 'abc' }), 'changes.0.sourceTimestamp');
    });

    it('11: fields that are right alone and contradict each other are an error (ADR-0002)', () => {
        expectError(message({ reason: 'CommFailure' }), 'WTG01.ActivePower');
        expectError(message({ value: null }), 'WTG01.ActivePower');
    });

    it('9: an unknown field is ignored, so a minor version does not break the client', () => {
        const result = parseTagsChanged(message({ deadband: 5 }, { origin: 'spontaneous' }));

        expect(result.ok).toBe(true);
        expect(result.ok && result.value.changes[0]).not.toHaveProperty('deadband');
        expect(result.ok && result.value).not.toHaveProperty('origin');
    });

    it.each([
        ['null', null],
        ['a string', 'TagsChanged'],
        ['an array', [12]],
    ])('10: %s instead of an object is an error', (_case, input) => {
        expectError(input, '(message)');
    });
});
