export const ALARM_PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type AlarmPriority = (typeof ALARM_PRIORITIES)[number];

export const ALARM_CONDITIONS = ['AboveRated', 'AboveMaximum', 'NoData', 'SourceSilent'] as const;
export type AlarmCondition = (typeof ALARM_CONDITIONS)[number];

export const ALARM_STATES = ['Normal', 'Unacknowledged', 'Acknowledged', 'ReturnedUnacknowledged'] as const;
export type AlarmState = (typeof ALARM_STATES)[number];

export type AlarmTransition = 'Raised' | 'Worsened' | 'Eased' | 'Ended' | 'Acknowledged';

export interface Alarm {
    readonly id: string;
    readonly subject: string;
    readonly condition: AlarmCondition;
    readonly priority: AlarmPriority;
    readonly state: AlarmState;
    readonly number: number;
    readonly raisedAt: Date;
    readonly endedAt: Date | null;
}

/** The server counts a new occurrence also when an alarm becomes worse: it asks for attention again. */
export function occurrence({ id, number }: Alarm): string {
    return `${id}#${String(number)}`;
}

export interface AlarmList {
    readonly sequence: number;
    readonly alarms: readonly Alarm[];
}

export interface AlarmLogLine {
    readonly id: number;
    readonly at: Date;
    readonly subject: string;
    readonly condition: AlarmCondition;
    readonly priority: AlarmPriority;
    readonly transition: AlarmTransition;
    readonly user: string | null;
}

export interface AlarmCount {
    readonly all: number;
    readonly unacknowledged: number;
}

export function needsAcknowledgement({ state }: Alarm): boolean {
    return state === 'Unacknowledged' || state === 'ReturnedUnacknowledged';
}

/**
 * The most important first, then the newest. The state plays no part: an acknowledgement moves no row, so the next click
 * does not land on another alarm.
 */
export function inOrderOfImportance(alarms: readonly Alarm[]): readonly Alarm[] {
    return alarms.toSorted(
        (a, b) =>
            ALARM_PRIORITIES.indexOf(a.priority) - ALARM_PRIORITIES.indexOf(b.priority) ||
            b.raisedAt.getTime() - a.raisedAt.getTime() ||
            a.id.localeCompare(b.id),
    );
}

export function countByPriority(alarms: readonly Alarm[]): Readonly<Record<AlarmPriority, AlarmCount>> {
    const count = (priority: AlarmPriority): AlarmCount => {
        const same = alarms.filter((alarm) => alarm.priority === priority);

        return { all: same.length, unacknowledged: same.filter(needsAcknowledgement).length };
    };

    return { High: count('High'), Medium: count('Medium'), Low: count('Low') };
}
