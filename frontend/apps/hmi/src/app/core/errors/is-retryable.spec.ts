import { HttpErrorResponse } from '@angular/common/http';

import { isRetryable } from './is-retryable';

describe('isRetryable', () => {
    it.each([0, 408, 429, 502, 503, 504])('repeats after HTTP %i: it may pass by itself', (status) => {
        expect(isRetryable(new HttpErrorResponse({ status }))).toBe(true);
    });

    it.each([400, 401, 403, 404, 500])('does not repeat after HTTP %i: the answer would be the same', (status) => {
        expect(isRetryable(new HttpErrorResponse({ status }))).toBe(false);
    });
});
