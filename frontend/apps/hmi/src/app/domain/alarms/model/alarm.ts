/** From the most important one: the order of the list. */
export const ALARM_PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type AlarmPriority = (typeof ALARM_PRIORITIES)[number];

export const ALARM_CONDITIONS = ['AboveRated', 'AboveMaximum', 'NoData', 'SourceSilent'] as const;
export type AlarmCondition = (typeof ALARM_CONDITIONS)[number];

export const ALARM_STATES = ['Normal', 'Unacknowledged', 'Acknowledged', 'ReturnedUnacknowledged'] as const;
export type AlarmState = (typeof ALARM_STATES)[number];

export type AlarmTransition = 'Raised' | 'Worsened' | 'Eased' | 'Ended' | 'Acknowledged';

export interface Alarm {
    readonly id: string;
    /** What it is about: a turbine or a data source. */
    readonly subject: string;
    readonly condition: AlarmCondition;
    readonly priority: AlarmPriority;
    readonly state: AlarmState;
    /** Which occurrence this is; an acknowledgement names it (ADR-0043). */
    readonly number: number;
    readonly raisedAt: Date;
    /** `null` while the cause is there. */
    readonly endedAt: Date | null;
}

export interface AlarmList {
    /** Grows with every change; a restarted server counts from the beginning. */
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
    /** Who acknowledged; `null` when it was no person, or nobody knows any more. */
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
