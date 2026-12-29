import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { Observable } from 'rxjs';

import { AccessApi } from './access.api';
import { provideAccessApi } from './access.provider';
import { UNAUTHORIZED_REQUESTS, unauthorizedInterceptor } from './unauthorized';

/** How often a request answered with this status is reported. */
function reports(ask: () => Observable<unknown>, status: number): number {
    let reported = 0;
    TestBed.inject(UNAUTHORIZED_REQUESTS).subscribe(() => reported++);
    ask().subscribe({ error: () => undefined });
    TestBed.inject(HttpTestingController)
        .expectOne(() => true)
        .flush(null, { status, statusText: 'Refused' });

    return reported;
}

describe('unauthorizedInterceptor', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([unauthorizedInterceptor])),
                provideHttpClientTesting(),
                provideAccessApi(),
            ],
        });
    });

    it.each([
        [401, 1],
        [403, 0], // the session is fine, the permission is missing
        [503, 0],
    ])('reports HTTP %i to any request %i times', (status, expected) => {
        expect(reports(() => TestBed.inject(HttpClient).get('/api/v1/alarms/log'), status)).toBe(expected);
    });

    it('leaves the error to the one who asked', () => {
        const failed = vi.fn();
        TestBed.inject(HttpClient).get('/api/v1/alarms/log').subscribe({ error: failed });

        TestBed.inject(HttpTestingController)
            .expectOne('/api/v1/alarms/log')
            .flush(null, { status: 401, statusText: 'Refused' });

        expect(failed).toHaveBeenCalledTimes(1);
    });

    it('does not report "nobody is logged in", or asking for the session would ask again without end', () => {
        expect(reports(() => TestBed.inject(AccessApi).getSession(), 401)).toBe(0);
    });

    it('does not report a wrong password', () => {
        expect(reports(() => TestBed.inject(AccessApi).logIn({ login: 'anna', password: 'wrong' }), 401)).toBe(0);
    });
});
