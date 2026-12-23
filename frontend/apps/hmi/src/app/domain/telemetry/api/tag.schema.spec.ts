// Table of examples for the hub message parser, agreed before the code (step F2a). Row numbers match the table.
import { parseTagChanged } from './tag.schema';

/** A valid TagChanged argument as the server sends it; each test changes one thing. */
function message(tag: Record<string, unknown> = {}, rest: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        sequence: 12,
        tag: {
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
        ...rest,
    };
}

function expectError(input: unknown, field: string): void {
    const result = parseTagChanged(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
        expect(result.error).toContain(field);
    }
}

describe('parseTagChanged', () => {
    it('1: a valid message becomes a delta with dates', () => {
        const result = parseTagChanged(message());

        expect(result).toEqual({
            ok: true,
            value: {
                sequence: 12,
                tag: {
                    name: 'WTG01.ActivePower',
                    value: 964.3673706054688,
                    unit: 'kW',
                    source: 'WTG01',
                    quality: 'Good',
                    reason: 'None',
                    sourceTimestamp: new Date('2026-12-14T11:53:53.270Z'),
                    receivedTimestamp: new Date('2026-12-14T11:53:53.270Z'),
                },
            },
        });
    });

    it('2: no value yet stays null, never 0', () => {
        const result = parseTagChanged(
            message({
                value: null,
                quality: 'Bad',
                reason: 'NoDataYet',
                sourceTimestamp: null,
                receivedTimestamp: null,
            }),
        );

        expect(result.ok && result.value.tag).toMatchObject({
            value: null,
            sourceTimestamp: null,
            receivedTimestamp: null,
        });
    });

    it('3: a lost connection keeps the last value, marked Bad', () => {
        const result = parseTagChanged(message({ value: 470.9, quality: 'Bad', reason: 'CommFailure' }));

        expect(result.ok && result.value.tag).toMatchObject({ value: 470.9, quality: 'Bad', reason: 'CommFailure' });
    });

    it('4: an unknown quality is an error, not a default', () => {
        expectError(message({ quality: 'Excellent' }), 'tag.quality');
    });

    it('5: an unknown reason is an error', () => {
        expectError(message({ reason: 'Overheat' }), 'tag.reason');
    });

    it('6: a number sent as a string is an error', () => {
        expectError(message({ value: '12.5' }), 'tag.value');
    });

    it.each([
        ['missing', undefined],
        ['fractional', 12.5],
        ['negative', -1],
    ])('7: a %s sequence is an error', (_case, sequence) => {
        expectError(message({}, { sequence }), 'sequence');
    });

    it('8: a timestamp that is not a date is an error', () => {
        expectError(message({ sourceTimestamp: 'abc' }), 'tag.sourceTimestamp');
    });

    it('9: an unknown field is ignored, so a minor version does not break the client', () => {
        const result = parseTagChanged(message({ deadband: 5 }, { origin: 'spontaneous' }));

        expect(result.ok).toBe(true);
        expect(result.ok && result.value.tag).not.toHaveProperty('deadband');
        expect(result.ok && result.value).not.toHaveProperty('origin');
    });

    it.each([
        ['null', null],
        ['a string', 'TagChanged'],
        ['an array', [12]],
    ])('10: %s instead of an object is an error', (_case, input) => {
        expectError(input, '(message)');
    });
});
