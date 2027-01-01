import { HttpErrorResponse } from '@angular/common/http';

import { describeDataError } from '../../../core/errors';

const ALARM_ERROR_TEXTS = {
    changed: (subject: string): string => `${subject}: the alarm has changed since. Look at it again.`,
    gone: (subject: string): string => `${subject}: the SCADA has no such alarm.`,
    unknown: (subject: string, reason: string): string => `${subject}: acknowledgement outcome unknown. ${reason}`,
    notAcknowledged: (subject: string, reason: string): string => `${subject}: not acknowledged. ${reason}`,
    logUnreadable: 'The SCADA server cannot read the log of alarms now. The list is not affected.',
};

interface AcknowledgeFailure {
    readonly kind: 'refused' | 'unknown';
    readonly text: string;
}

export function describeAcknowledgeError(error: unknown, subject: string): AcknowledgeFailure {
    const reason = describeDataError(error, 'alarms');

    // CMD-1: losing the response leaves the outcome unknown.
    if (!(error instanceof HttpErrorResponse) || error.status < 400 || error.status === 408 || error.status >= 500) {
        return { kind: 'unknown', text: ALARM_ERROR_TEXTS.unknown(subject, reason) };
    }
    if (error.status === 409) return { kind: 'refused', text: ALARM_ERROR_TEXTS.changed(subject) };
    if (error.status === 404) return { kind: 'refused', text: ALARM_ERROR_TEXTS.gone(subject) };

    return { kind: 'refused', text: ALARM_ERROR_TEXTS.notAcknowledged(subject, reason) };
}

export function describeAlarmLogError(error: unknown): string {
    return error instanceof HttpErrorResponse && error.status === 503
        ? ALARM_ERROR_TEXTS.logUnreadable
        : describeDataError(error, 'alarmLog');
}
