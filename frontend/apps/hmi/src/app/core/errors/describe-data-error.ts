import { HttpErrorResponse } from '@angular/common/http';

import { TimeoutError } from 'rxjs';

import { ERROR_TEXTS } from './error.texts';

export const NO_RESPONSE = ERROR_TEXTS.noResponse;
export const CONTRACT_MISMATCH = ERROR_TEXTS.contractMismatch;

const NO_ANSWER = new Set([0, 502, 503, 504]);

export function describeDataError(error: unknown, subject: keyof typeof ERROR_TEXTS.notLoaded): string {
    if (error instanceof TimeoutError) {
        return NO_RESPONSE;
    }
    if (error instanceof HttpErrorResponse) {
        return NO_ANSWER.has(error.status) ? NO_RESPONSE : ERROR_TEXTS.httpStatus(error.status);
    }

    return ERROR_TEXTS.notLoaded[subject];
}
