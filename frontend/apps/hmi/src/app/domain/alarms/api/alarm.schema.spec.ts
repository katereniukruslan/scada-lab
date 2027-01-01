import { expectTypeOf } from 'vitest';

import {
    AlarmPriority,
    type AlarmCondition,
    type AlarmListResponse,
    type AlarmResponse,
    type AlarmTransition,
} from '@scadalab/api/alarms/model';

import { ALARM_PRIORITIES, type Alarm, type AlarmLogLine } from '../model/alarm';
import { toAlarmList } from './alarm.mapper';
import { parseAlarmsChanged, type AlarmListWire } from './alarm.schema';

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
                ...alarm,
            },
        ],
    };
}

describe('the current alarm list on REST and SignalR', () => {
    it('ALARM-3: the generated contract requires an end time only on a returned occurrence', () => {
        type Returned = Extract<AlarmResponse, { state: 'ReturnedUnacknowledged' }>;
        type Active = Exclude<AlarmResponse, Returned>;
        expectTypeOf<Active['state']>().toEqualTypeOf<'Acknowledged' | 'Unacknowledged'>();
        expectTypeOf<Extract<Active, { endedAt?: unknown }>>().toBeNever();
        expectTypeOf<Returned['endedAt']>().toEqualTypeOf<string>();
    });

    it('covers the generated condition and log transition types in the HMI', () => {
        expectTypeOf<Alarm['condition']>().toEqualTypeOf<AlarmCondition>();
        expectTypeOf<AlarmLogLine['transition']>().toEqualTypeOf<AlarmTransition>();
    });

    it('orders every contract priority exactly once for the operator', () => {
        expectTypeOf<(typeof ALARM_PRIORITIES)[number]>().toEqualTypeOf<AlarmPriority>();
        expect([...ALARM_PRIORITIES].sort()).toEqual(Object.values(AlarmPriority).sort());
    });

    it('accepts all generated list variants and feeds the same typed mapper', () => {
        expectTypeOf<AlarmListResponse>().toExtend<AlarmListWire>();
        expectTypeOf<AlarmListWire>().toExtend<AlarmListResponse>();
    });

    it.each([-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects unusable sequence %s on both paths', (sequence) => {
        const input = { sequence, alarms: [] };
        expect(() => toAlarmList(input)).toThrow();
        expect(parseAlarmsChanged(input).ok).toBe(false);
    });

    const end = '2026-12-27T12:15:46.123+00:00';

    it.each([
        { state: 'Normal' },
        { state: 'ReturnedUnacknowledged' },
        { state: 'Normal', endedAt: null },
        { state: 'Normal', endedAt: end },
        { state: 'Unacknowledged', endedAt: end },
        { state: 'Acknowledged', endedAt: end },
        { state: 'ReturnedUnacknowledged', endedAt: null },
    ])('rejects $state with end time $endedAt on the hub', (fields) => {
        const input = message(fields);
        expect(parseAlarmsChanged(input).ok).toBe(false);
    });

    const fields = {
        id: 'WTG05.OverPower',
        subject: 'WTG05',
        condition: 'AboveMaximum',
        priority: 'High',
        number: 1,
        raisedAt: '2026-12-27T13:13:46.123+01:00',
    } as const;

    it.each([-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1])('ALARM-1: rejects occurrence %s on both paths', (number) => {
        const input = { sequence: 1, alarms: [{ ...fields, state: 'Unacknowledged' as const, number }] };
        expect(() => toAlarmList(input)).toThrow();
        expect(parseAlarmsChanged(input).ok).toBe(false);
    });

    it.each([1, Number.MAX_SAFE_INTEGER])('preserves the exact counter %s on both paths', (number) => {
        const input = { sequence: number, alarms: [{ ...fields, state: 'Unacknowledged' as const, number }] };
        const list = toAlarmList(input);
        expect(list.sequence).toBe(number);
        expect(list.alarms[0]?.number).toBe(number);
        expect(parseAlarmsChanged(input)).toEqual({ ok: true, value: list });
    });

    it.each([
        { ...fields, state: 'Unacknowledged' },
        { ...fields, state: 'Acknowledged' },
        { ...fields, state: 'ReturnedUnacknowledged', endedAt: end },
    ] satisfies AlarmResponse[])('ALARM-3: reads $state identically on both paths', (alarm) => {
        const input = { sequence: 12, alarms: [alarm] };
        const list = toAlarmList(input);
        expect(list.alarms[0]?.raisedAt).toEqual(new Date('2026-12-27T12:13:46.123Z'));
        expect(list.alarms[0]?.endedAt).toEqual(alarm.state === 'ReturnedUnacknowledged' ? new Date(end) : null);
        expect(parseAlarmsChanged(input)).toEqual({ ok: true, value: list });
    });

    it('accepts the previous active shape with a null end on both paths', () => {
        const alarm = { ...fields, state: 'Unacknowledged', endedAt: null } as const;
        const input = { sequence: 12, alarms: [alarm] };
        expect(parseAlarmsChanged(input)).toEqual({ ok: true, value: toAlarmList(input) });
    });
});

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
