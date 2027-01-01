import * as z from 'zod/mini';

import { AlarmCondition, AlarmPriority } from '@scadalab/api/alarms/model';

import { describeIssues, type ParseResult } from '../../../core/channels';
import type { AlarmList } from '../model/alarm';
import { ACTIVE_STATES, toAlarmList } from './alarm.mapper';

const counter = z.int().check(z.positive());
const timestamp = z.iso.datetime({ offset: true });
const fields = {
    id: z.string(),
    subject: z.string(),
    condition: z.enum(AlarmCondition),
    priority: z.enum(AlarmPriority),
    number: counter,
    raisedAt: timestamp,
};

// ADR-0043: both REST and SignalR carry the current list, which excludes Normal.
const alarmList = z.object({
    sequence: counter,
    alarms: z.array(
        z.discriminatedUnion('state', [
            // Active alarms omit endedAt in v2. A v1 server sends null until it restarts.
            z.object({
                ...fields,
                state: z.literal(ACTIVE_STATES),
                endedAt: z.optional(z.null()),
            }),
            z.object({ ...fields, state: z.literal('ReturnedUnacknowledged'), endedAt: timestamp }),
        ]),
    ),
});

export type AlarmListWire = z.output<typeof alarmList>;

export function parseAlarmsChanged(input: unknown): ParseResult<AlarmList> {
    const result = alarmList.safeParse(input);

    if (!result.success) return { ok: false, error: describeIssues(result.error.issues) };

    try {
        return { ok: true, value: toAlarmList(result.data) };
    } catch (error) {
        return { ok: false, error: String(error) };
    }
}
