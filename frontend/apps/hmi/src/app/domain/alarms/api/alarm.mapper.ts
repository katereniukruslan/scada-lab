import type { AlarmListResponse, AlarmLogLineResponse, AlarmResponse } from '@scadalab/api/alarms/model';

import type { Alarm, AlarmList, AlarmLogLine } from '../model/alarm';

export const ACTIVE_STATES = ['Unacknowledged', 'Acknowledged'] as const;

function alarmTime(value: string): Date {
    // A malformed null would otherwise turn into the Unix epoch.
    if (typeof value !== 'string') throw new Error('Missing alarm timestamp.');
    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) throw new Error('Invalid alarm timestamp.');

    return date;
}

function isPositiveCounter(value: number): boolean {
    return Number.isSafeInteger(value) && value > 0;
}

function toAlarm(dto: AlarmResponse): Alarm {
    // ALARM-1: a rounded occurrence number could acknowledge a different occurrence.
    if (!isPositiveCounter(dto.number)) throw new Error('Invalid alarm occurrence number.');
    const raisedAt = alarmTime(dto.raisedAt);

    // ALARM-3: never offer an acknowledgement for an inconsistent occurrence during a rollout.
    if (dto.state === 'ReturnedUnacknowledged') {
        return { ...dto, raisedAt, endedAt: alarmTime(dto.endedAt) };
    }
    if (!ACTIVE_STATES.includes(dto.state)) {
        throw new Error('Unexpected state in the current alarm list.');
    }
    if ('endedAt' in dto && dto.endedAt !== null) throw new Error('An active alarm has an end time.');

    return { ...dto, raisedAt, endedAt: null };
}

export function toAlarmList({ sequence, alarms }: AlarmListResponse): AlarmList {
    if (!isPositiveCounter(sequence)) throw new Error('Invalid alarm list sequence.');

    return { sequence, alarms: alarms.map(toAlarm) };
}

export function toAlarmLogLine(line: AlarmLogLineResponse): AlarmLogLine {
    const { id, at, subject, condition, priority, transition, user } = line;

    return { id, at: new Date(at), subject, condition, priority, transition, user };
}
