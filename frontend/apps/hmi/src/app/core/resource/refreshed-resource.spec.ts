import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { of, Subject, throwError, type Observable } from 'rxjs';

import { PageActivity } from '../browser';
import { Loadable } from '../loadable';
import { refreshedResource } from './refreshed-resource';

const EVERY_MS = 5_000;

function setUp({ timed = false, evented = false, first = of(1) }) {
    const load = vi.fn((): Observable<number> => first);
    const [events, wakeUps] = [new Subject<void>(), new Subject<void>()];
    let isHidden = false;
    // No connection is provided: a read by request needs none.
    TestBed.configureTestingModule({
        providers: [{ provide: PageActivity, useValue: { wakeUps, isHidden: () => isHidden } }],
    });
    const resource = TestBed.runInInjectionContext(() =>
        refreshedResource({
            load,
            describeError: () => 'No answer.',
            ...(timed ? { everyMs: EVERY_MS } : {}),
            ...(evented ? { refreshOn: events } : {}),
        }),
    );
    TestBed.tick();
    const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

    return {
        load,
        resource,
        pass,
        hide: () => (isHidden = true),
        show: async () => {
            isHidden = false;
            wakeUps.next();
            await pass(0);
        },
        tell: async () => {
            events.next();
            await pass(0);
        },
    };
}

function failure(status: number): Observable<number> {
    return throwError(() => new HttpErrorResponse({ status }));
}

describe('refreshedResource', () => {
    it('does not compile when load wants parameters and nobody gives them', () => {
        const forget = () =>
            // @ts-expect-error `params` is missing
            refreshedResource({
                load: (tag: string) => of(tag),
                describeError: () => 'No answer.',
            });

        expect(forget).toBeTypeOf('function');
    });

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('asks once when it has neither a time nor an event', async () => {
        const { load, resource, pass } = setUp({});
        await pass(600_000);

        expect(load).toHaveBeenCalledTimes(1);
        expect(resource()).toEqual(Loadable.result(1));
    });

    it('asks by time and by event together: one does not switch the other off', async () => {
        const { load, pass, tell } = setUp({ timed: true, evented: true });
        await pass(EVERY_MS);
        expect(load).toHaveBeenCalledTimes(2);

        await tell();
        expect(load).toHaveBeenCalledTimes(3);

        await pass(EVERY_MS);
        expect(load).toHaveBeenCalledTimes(4);
    });

    it.each([500, 503])('asks at the next event after HTTP %i', async (status) => {
        const { load, resource, pass, tell } = setUp({ evented: true, first: failure(status) });
        await pass(0);
        expect(resource()).toEqual({ state: 'error', error: 'No answer.' });
        load.mockReturnValue(of(2));

        await tell();

        expect(resource()).toEqual(Loadable.result(2));
    });

    it('waits with an event until the page is shown', async () => {
        const { load, pass, hide, show, tell } = setUp({ timed: true, evented: true });
        await pass(0);
        hide();
        await pass(EVERY_MS); // the pause that had begun
        const asked = load.mock.calls.length;

        await tell();
        await pass(600_000);
        expect(load).toHaveBeenCalledTimes(asked);

        await show();
        expect(load).toHaveBeenCalledTimes(asked + 1);
    });
});
