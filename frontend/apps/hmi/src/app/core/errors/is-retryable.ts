import { HttpErrorResponse } from '@angular/common/http';

const REQUEST_TIMEOUT = 408;
const TOO_MANY_REQUESTS = 429;

/** Whether the same request may succeed later. Any other 4xx says that the request itself is wrong. */
export function isRetryable(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) return true;
    const { status } = error;
    const isClientError = status >= 400 && status < 500;

    return !isClientError || status === REQUEST_TIMEOUT || status === TOO_MANY_REQUESTS;
}
