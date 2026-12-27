import { parseAlarmsChanged } from './alarm.schema';

/** The example of docs/api/alarms-hub-changelog.md; each test changes one thing. */
function message(alarm: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        sequence: 12,
        alarms: [
            {
                id: 'WTG05.OverPower',
                subject: 'WTG05',
                condition: 'AboveMaximum',
                priority: 'High',
                state: 'Unacknowledged',
                number: 1,
                raisedAt: '2026-12-27T12:13:46.123+00:00',
                endedAt: null,
                ...alarm,
            },
        ],
    };
}

describe('parseAlarmsChanged', () => {
    it('makes dates of the times and keeps "not over yet" null', () => {
        const result = parseAlarmsChanged(message());

        expect(result.ok && result.value.alarms[0]).toEqual({
            id: 'WTG05.OverPower',
            subject: 'WTG05',
            condition: 'AboveMaximum',
            priority: 'High',
            state: 'Unacknowledged',
            number: 1,
            raisedAt: new Date('2026-12-27T12:13:46.123Z'),
            endedAt: null,
        });
    });

    it.each([
        ['priority', 'Urgent'],
        ['state', 'Shelved'],
        ['condition', 'Overheat'],
        ['number', '1'],
        ['raisedAt', null],
    ])('refuses an unknown %s instead of guessing', (field, value) => {
        const result = parseAlarmsChanged(message({ [field]: value }));

        expect(!result.ok && result.error).toContain(`alarms.0.${field}`);
    });
});
