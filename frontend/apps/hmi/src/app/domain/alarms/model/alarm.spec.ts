import { expectTypeOf } from 'vitest';

import {
    countByPriority,
    inOrderOfImportance,
    occurrence,
    type Alarm,
    type AlarmPriority,
    type AlarmState,
} from './alarm';

function alarm(id: string, priority: AlarmPriority, state: AlarmState, minute: number): Alarm {
    const raisedAt = new Date(Date.UTC(2026, 11, 27, 12, minute));
    const fields = {
        id,
        subject: id,
        condition: 'NoData' as const,
        priority,
        number: 1,
        raisedAt,
    };

    return state === 'ReturnedUnacknowledged'
        ? { ...fields, state, endedAt: new Date(raisedAt.getTime() + 1000) }
        : { ...fields, state, endedAt: null };
}

describe('alarms', () => {
    it('ALARM-1: identifies an occurrence with just the alarm ID and number', () => {
        expect(occurrence({ id: 'a', number: 1 })).not.toBe(occurrence({ id: 'a', number: 2 }));
    });

    it('ALARM-3: an ended alarm must carry an end time', () => {
        type Returned = Extract<Alarm, { state: 'ReturnedUnacknowledged' }>;
        expectTypeOf<Returned['endedAt']>().toEqualTypeOf<Date>();
        expectTypeOf<Omit<Returned, 'endedAt'> & { endedAt: null }>().not.toExtend<Alarm>();
    });

    it('stand by priority, then the newest first; an acknowledgement moves none', () => {
        const before = [
            alarm('old', 'Medium', 'Unacknowledged', 1),
            alarm('low', 'Low', 'Unacknowledged', 9),
            alarm('new', 'Medium', 'Unacknowledged', 5),
            alarm('high', 'High', 'Unacknowledged', 0),
        ];
        const after = before.map((one): Alarm =>
            one.id === 'new' ? { ...one, state: 'Acknowledged', endedAt: null } : one,
        );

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
