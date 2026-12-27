import { HttpErrorResponse } from '@angular/common/http';

import { describeDataError } from '../../../core/errors';

const ALARM_ERROR_TEXTS = {
    changed: (subject: string): string => `${subject}: the alarm has changed since. Look at it again.`,
    gone: (subject: string): string => `${subject}: the SCADA has no such alarm.`,
    notAcknowledged: (subject: string, reason: string): string => `${subject}: not acknowledged. ${reason}`,
    logUnreadable: 'The SCADA server cannot read the log of alarms now. The list is not affected.',
};

/** The statuses with a meaning of their own: docs/api/alarms-changelog.md. */
export function describeAcknowledgeError(error: unknown, subject: string): string {
    if (error instanceof HttpErrorResponse) {
        if (error.status === 409) return ALARM_ERROR_TEXTS.changed(subject);
        if (error.status === 404) return ALARM_ERROR_TEXTS.gone(subject);
    }

    return ALARM_ERROR_TEXTS.notAcknowledged(subject, describeDataError(error, 'alarms'));
}

export function describeAlarmLogError(error: unknown): string {
    return error instanceof HttpErrorResponse && error.status === 503
        ? ALARM_ERROR_TEXTS.logUnreadable
        : describeDataError(error, 'alarmLog');
}
