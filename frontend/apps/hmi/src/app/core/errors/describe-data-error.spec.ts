import { HttpErrorResponse } from '@angular/common/http';

import { firstValueFrom, NEVER, timeout } from 'rxjs';

import { describeDataError } from './describe-data-error';

describe('describeDataError', () => {
    it('says the server does not answer for a timeout (S-07, ADR-0025)', async () => {
        vi.useFakeTimers();
        const request = firstValueFrom(NEVER.pipe(timeout({ first: 1 })));
        const failure: Promise<unknown> = request.catch((error: unknown) => error);
        await vi.advanceTimersByTimeAsync(1);
        vi.useRealTimers();

        expect(describeDataError(await failure, 'tags')).toBe('The SCADA server does not answer.');
    });

    it.each([0, 502, 503, 504])('says the server does not answer for HTTP %i (nobody answered)', (status) => {
        expect(describeDataError(new HttpErrorResponse({ status }), 'tags')).toBe('The SCADA server does not answer.');
    });

    it('names the status when the server itself answered with an error', () => {
        expect(describeDataError(new HttpErrorResponse({ status: 500 }), 'tags')).toBe(
            'The SCADA server answered with HTTP 500.',
        );
    });

    it('names what was being loaded for a failure it cannot explain', () => {
        expect(describeDataError(new Error('boom'), 'events')).toBe('The events could not be loaded.');
    });
});
