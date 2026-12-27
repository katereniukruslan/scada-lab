import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NEVER, of, Subject, throwError, type Observable } from 'rxjs';

import { PageActivity } from '../../../core/browser';
import { LOADING, result } from '../../../core/loadable';
import { HistoryApi } from '../api/history.api';
import type { TagHistory, TagHistoryQuery } from '../model/tag-history';
import { tagHistoryResource } from './tag-history.resource';

const FIRST: TagHistory = { from: new Date(0), to: new Date(1000), spans: [] };
const SECOND: TagHistory = { from: new Date(5000), to: new Date(6000), spans: [] };

function failure(status: number): Observable<TagHistory> {
    return throwError(() => new HttpErrorResponse({ status }));
}

function setUp(first: Observable<TagHistory>) {
    const get = vi.fn<(query: TagHistoryQuery) => Observable<TagHistory>>(() => first);
    const wakeUps = new Subject<void>();
    let isHidden = false;
    TestBed.configureTestingModule({
        providers: [
            { provide: HistoryApi, useValue: { get } },
            { provide: PageActivity, useValue: { wakeUps, isHidden: () => isHidden } },
        ],
    });
    const query = signal<TagHistoryQuery | null>({
        tag: 'WTG01.ActivePower',
        period: { kind: 'last', lengthMs: 900_000 },
    });
    const resource = TestBed.runInInjectionContext(() => tagHistoryResource(query));
    TestBed.tick();

    return {
        get,
        query,
        resource,
        hide: () => (isHidden = true),
        show: () => {
            isHidden = false;
            wakeUps.next();
        },
        pass: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    };
}

describe('tagHistoryResource', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('asks again 5 s after the answer', async () => {
        const { get, resource, pass } = setUp(of(FIRST));
        await pass(4_900);
        expect(resource()).toEqual(result(FIRST));
        expect(get).toHaveBeenCalledTimes(1);

        get.mockReturnValue(of(SECOND));
        await pass(200);

        expect(resource()).toEqual(result(SECOND));
    });

    it('never has two requests on their way', async () => {
        const { get, pass } = setUp(NEVER);

        await pass(4_900);

        expect(get).toHaveBeenCalledTimes(1);
    });

    it('keeps the chart when a refresh fails, says why, and recovers by itself', async () => {
        const { get, resource, pass } = setUp(of(FIRST));
        get.mockReturnValue(failure(502));
        await pass(5_100);
        expect(resource()).toEqual({ state: 'stale', value: FIRST, error: 'The SCADA server does not answer.' });

        get.mockReturnValue(of(SECOND));
        await pass(5_000);

        expect(resource()).toEqual(result(SECOND));
    });

    it('gives up a request the server never answers and goes on', async () => {
        const { get, resource, pass } = setUp(NEVER);

        await pass(5_100);
        expect(resource()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });

        get.mockReturnValue(of(SECOND));
        await pass(5_000);
        expect(resource()).toEqual(result(SECOND));
    });

    it('does not repeat a request the server refused', async () => {
        const { get, pass } = setUp(failure(404));

        await pass(60_000);

        expect(get).toHaveBeenCalledTimes(1);
    });

    it('asks for nothing while the page is hidden, and at once when it is shown again', async () => {
        const { get, hide, show, pass } = setUp(of(FIRST));
        hide();
        await pass(5_100); // the pause that had already begun
        const asked = get.mock.calls.length;
        await pass(600_000);
        expect(get).toHaveBeenCalledTimes(asked);

        show();
        await pass(0);

        expect(get).toHaveBeenCalledTimes(asked + 1);
    });

    it('drops the old chart and its refresh when the query changes', async () => {
        const { get, query, resource, pass } = setUp(of(FIRST));
        await pass(100);
        get.mockReturnValue(NEVER);

        query.set({ tag: 'WTG02.ActivePower', period: { kind: 'last', lengthMs: 900_000 } });
        TestBed.tick();
        await pass(4_900);

        expect(resource()).toEqual(LOADING);
        expect(get.mock.calls.map(([{ tag }]) => tag)).toEqual(['WTG01.ActivePower', 'WTG02.ActivePower']);
    });

    it('reads a period of the past once', async () => {
        const { get, query, pass } = setUp(of(FIRST));
        query.set({ tag: 'WTG01.ActivePower', period: { kind: 'fixed', from: new Date(0), to: new Date(1000) } });
        TestBed.tick();
        await pass(60_000);

        expect(get.mock.calls.filter(([{ period }]) => period.kind === 'fixed')).toHaveLength(1);
    });

    it('asks for nothing without a query', async () => {
        const { get, query, pass } = setUp(of(FIRST));
        query.set(null);
        TestBed.tick();
        get.mockClear();

        await pass(20_000);

        expect(get).not.toHaveBeenCalled();
    });
});
