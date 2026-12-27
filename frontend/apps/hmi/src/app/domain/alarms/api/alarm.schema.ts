import * as z from 'zod/mini';

import { describeIssues, type ParseResult } from '../../../core/channels';
import { ALARM_CONDITIONS, ALARM_PRIORITIES, ALARM_STATES, type AlarmList } from '../model/alarm';
import { toAlarmList } from './alarm.mapper';

const timestamp = z.iso.datetime({ offset: true });

const alarmsChanged = z.object({
    sequence: z.int().check(z.nonnegative()),
    alarms: z.array(
        z.object({
            id: z.string(),
            subject: z.string(),
            condition: z.enum(ALARM_CONDITIONS),
            priority: z.enum(ALARM_PRIORITIES),
            state: z.enum(ALARM_STATES),
            number: z.int(),
            raisedAt: timestamp,
            endedAt: z.nullable(timestamp),
        }),
    ),
});

export function parseAlarmsChanged(input: unknown): ParseResult<AlarmList> {
    const result = alarmsChanged.safeParse(input);

    return result.success
        ? { ok: true, value: toAlarmList(result.data) }
        : { ok: false, error: describeIssues(result.error.issues) };
}
