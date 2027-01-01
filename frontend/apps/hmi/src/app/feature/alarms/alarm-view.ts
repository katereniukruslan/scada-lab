import { needsAcknowledgement, occurrence, type Alarm } from '../../domain/alarms';

interface AcknowledgeAction {
    readonly available: boolean;
    readonly pending: boolean;
}

export interface AlarmView {
    readonly key: string;
    readonly alarm: Alarm;
    readonly waiting: boolean;
    readonly acknowledge: AcknowledgeAction | null;
}

export function alarmView(alarm: Alarm, action: AcknowledgeAction & { readonly permitted: boolean }): AlarmView {
    const waiting = needsAcknowledgement(alarm);
    const { permitted, available, pending } = action;

    return {
        key: occurrence(alarm),
        alarm,
        waiting,
        acknowledge: waiting && permitted ? { available, pending } : null,
    };
}
