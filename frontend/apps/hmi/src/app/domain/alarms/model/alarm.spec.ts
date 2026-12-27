import { countByPriority, inOrderOfImportance, type Alarm, type AlarmPriority, type AlarmState } from './alarm';

function alarm(id: string, priority: AlarmPriority, state: AlarmState, minute: number): Alarm {
    return {
        id,
        subject: id,
        condition: 'NoData',
        priority,
        state,
        number: 1,
        raisedAt: new Date(Date.UTC(2026, 11, 27, 12, minute)),
        endedAt: null,
    };
}

describe('alarms', () => {
    it('stand by priority, then the newest first; an acknowledgement moves none', () => {
        const before = [
            alarm('old', 'Medium', 'Unacknowledged', 1),
            alarm('low', 'Low', 'Unacknowledged', 9),
            alarm('new', 'Medium', 'Unacknowledged', 5),
            alarm('high', 'High', 'Unacknowledged', 0),
        ];
        const after = before.map((one): Alarm => (one.id === 'new' ? { ...one, state: 'Acknowledged' } : one));

        expect(inOrderOfImportance(before).map(({ id }) => id)).toEqual(['high', 'new', 'old', 'low']);
        expect(inOrderOfImportance(after).map(({ id }) => id)).toEqual(['high', 'new', 'old', 'low']);
    });

    it('are counted by priority; one that is over and not seen still asks for attention', () => {
        const counts = countByPriority([
            alarm('a', 'High', 'Acknowledged', 0),
            alarm('b', 'Low', 'ReturnedUnacknowledged', 0),
            alarm('c', 'Low', 'Acknowledged', 0),
        ]);

        expect(counts).toEqual({
            High: { all: 1, unacknowledged: 0 },
            Medium: { all: 0, unacknowledged: 0 },
            Low: { all: 2, unacknowledged: 1 },
        });
    });
});
