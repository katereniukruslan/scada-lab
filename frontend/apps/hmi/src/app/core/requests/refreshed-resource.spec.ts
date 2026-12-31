import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NEVER, of, Subject, throwError, type Observable } from 'rxjs';

import { provideFake } from '../../../testing';
import { PageActivity } from '../browser';
import { Loadable } from '../loadable';
import { refreshedResource } from './refreshed-resource';

const EVERY_MS = 5_000;

function setUp({ timed = false, evented = false, first = of(1) }) {
    const load = vi.fn<(tag: string) => Observable<number>>(() => first);
    const params = signal<string | null>('WTG01');
    const [events, wakeUps] = [new Subject<void>(), new Subject<void>()];
    let isHidden = false;
    // No connection is provided: a read by request needs none.
    TestBed.configureTestingModule({
        providers: [provideFake(PageActivity, { wakeUps, isHidden: () => isHidden })],
    });
    const resource = TestBed.runInInjectionContext(() =>
        refreshedResource({
            params,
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
        choose: (tag: string | null) => {
            params.set(tag);
            TestBed.tick();
        },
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

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Math, 'random').mockReturnValue(0);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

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

    it('never has two requests on their way', async () => {
        const { load, pass } = setUp({ timed: true, first: NEVER });

        await pass(EVERY_MS - 100);

        expect(load).toHaveBeenCalledTimes(1);
    });

    it('keeps the value when a refresh fails, says why, and recovers by itself', async () => {
        const { load, resource, pass } = setUp({ timed: true });
        load.mockReturnValue(failure(502));
        await pass(EVERY_MS + 100);
        expect(resource()).toEqual({ state: 'stale', last: 1, error: 'No answer.' });

        load.mockReturnValue(of(2));
        await pass(EVERY_MS);

        expect(resource()).toEqual(Loadable.result(2));
    });

    it('gives up a request the server never answers and goes on', async () => {
        const { load, resource, pass } = setUp({ timed: true, first: NEVER });
        await pass(5_100);
        expect(resource()).toEqual({ state: 'error', error: 'No answer.' });

        load.mockReturnValue(of(2));
        await pass(EVERY_MS);

        expect(resource()).toEqual(Loadable.result(2));
    });

    it('asks less and less often while the server is in trouble, and in time again once it answers', async () => {
        const { load, pass } = setUp({ timed: true, first: failure(503) });
        const askedWithin = async (ms: number) => {
            load.mockClear();
            await pass(ms);

            return load.mock.calls.length;
        };

        expect([await askedWithin(5_100), await askedWithin(9_800), await askedWithin(200)]).toEqual([1, 0, 1]);
        expect([await askedWithin(14_800), await askedWithin(15_200)]).toEqual([0, 2]);

        load.mockReturnValue(of(1));
        await pass(15_000);
        expect(await askedWithin(20_000)).toBe(4);
    });

    it.each([404, 500])('does not repeat a request answered with HTTP %i', async (status) => {
        const { load, pass } = setUp({ timed: true, first: failure(status) });

        await pass(60_000);

        expect(load).toHaveBeenCalledTimes(1);
    });

    it('drops the old value and its refresh when the parameters change', async () => {
        const { load, resource, pass, choose } = setUp({ timed: true });
        await pass(100);
        load.mockReturnValue(NEVER);

        choose('WTG02');
        await pass(EVERY_MS - 100);

        expect(resource()).toEqual(Loadable.loading);
        expect(load.mock.calls).toEqual([['WTG01'], ['WTG02']]);
    });

    it('asks for nothing without parameters', async () => {
        const { load, pass, choose } = setUp({ timed: true });
        choose(null);
        load.mockClear();

        await pass(20_000);

        expect(load).not.toHaveBeenCalled();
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
