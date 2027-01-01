// The header and the list show the most important first, independently of wire order.
export const ALARM_PRIORITIES = ['High', 'Medium', 'Low'] as const;

export type AlarmPriority = (typeof ALARM_PRIORITIES)[number];

export type AlarmCondition = 'AboveRated' | 'AboveMaximum' | 'NoData' | 'SourceSilent';

export type AlarmState = Alarm['state'];

export type AlarmTransition = 'Raised' | 'Worsened' | 'Eased' | 'Ended' | 'Acknowledged';

export interface AlarmOccurrenceId {
    readonly id: string;
    readonly number: number;
}

interface AlarmFields extends AlarmOccurrenceId {
    readonly subject: string;
    readonly condition: AlarmCondition;
    readonly priority: AlarmPriority;
    readonly raisedAt: Date;
}

// ADR-0043, ALARM-3: only an ended alarm still awaiting acknowledgement stays in the list.
export type Alarm = AlarmFields &
    (
        | { readonly state: 'Unacknowledged' | 'Acknowledged'; readonly endedAt: null }
        | { readonly state: 'ReturnedUnacknowledged'; readonly endedAt: Date }
    );

/** The server counts a new occurrence also when an alarm becomes worse: it asks for attention again. */
export function occurrence({ id, number }: AlarmOccurrenceId): string {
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

// CMD-3: only the current list can authorise an acknowledgement for a specific occurrence.
export function acknowledgeableOccurrences(current: readonly Alarm[] | null): ReadonlySet<string> {
    return new Set(current?.filter(needsAcknowledgement).map(occurrence));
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
