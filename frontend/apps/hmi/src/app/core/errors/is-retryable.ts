import { HttpErrorResponse } from '@angular/common/http';

const REQUEST_TIMEOUT = 408;
const TOO_MANY_REQUESTS = 429;
const INTERNAL_SERVER_ERROR = 500;

export function isRetryable(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) return true;
    const { status } = error;

    if (status === REQUEST_TIMEOUT || status === TOO_MANY_REQUESTS) return true;

    return status !== INTERNAL_SERVER_ERROR && !(status >= 400 && status < 500);
}
