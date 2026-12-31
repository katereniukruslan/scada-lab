import { HttpErrorResponse } from '@angular/common/http';

import { describeDataError } from '../../../core/errors';

const SESSION_ERROR_TEXTS = {
    refused: 'The login or the password is wrong.',
    noUsers: 'There are no users yet. Add one on the server: scripts/users.sh',
    usersUnreadable: 'The SCADA server cannot read its users now.',
};

export function describeSessionError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
        if (error.status === 401) return SESSION_ERROR_TEXTS.refused;
        if (error.status === 409) return SESSION_ERROR_TEXTS.noUsers;
        if (error.status === 503) return SESSION_ERROR_TEXTS.usersUnreadable;
    }

    return describeDataError(error, 'session');
}
