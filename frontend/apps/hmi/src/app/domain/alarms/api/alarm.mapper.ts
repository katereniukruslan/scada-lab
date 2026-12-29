import type { AlarmListResponse, AlarmLogLineResponse } from '@scadalab/api/alarms/model';

import type { AlarmList, AlarmLogLine } from '../model/alarm';

/** The hub sends the same shape as the REST API answers. */
export function toAlarmList({ sequence, alarms }: AlarmListResponse): AlarmList {
    return {
        sequence,
        alarms: alarms.map(({ id, subject, condition, priority, state, number, raisedAt, endedAt }) => ({
            id,
            subject,
            condition,
            priority,
            state,
            number,
            raisedAt: new Date(raisedAt),
            endedAt: endedAt === null ? null : new Date(endedAt),
        })),
    };
}

export function toAlarmLogLine(line: AlarmLogLineResponse): AlarmLogLine {
    const { id, at, subject, condition, priority, transition, user } = line;

    return { id, at: new Date(at), subject, condition, priority, transition, user };
}
