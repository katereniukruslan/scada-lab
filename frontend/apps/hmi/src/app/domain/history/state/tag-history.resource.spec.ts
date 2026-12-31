import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, Subject, type Observable } from 'rxjs';

import { provideFake } from '../../../../testing';
import { CONNECTION_RESTORED } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { HistoryApi } from '../api/history.api';
import type { TagHistory, TagHistoryQuery } from '../model/tag-history';
import { tagHistoryResource } from './tag-history.resource';

const FIRST: TagHistory = { from: new Date(0), to: new Date(1000), spans: [] };
const SECOND: TagHistory = { from: new Date(5000), to: new Date(6000), spans: [] };

function setUp() {
    const get = vi.fn<(query: TagHistoryQuery) => Observable<TagHistory>>(() => of(FIRST));
    const restored = new Subject<void>();
    TestBed.configureTestingModule({
        providers: [provideFake(HistoryApi, { get }), { provide: CONNECTION_RESTORED, useValue: restored }],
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
        reconnect: async () => {
            restored.next();
            await vi.advanceTimersByTimeAsync(0);
        },
        pass: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    };
}

describe('tagHistoryResource', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Math, 'random').mockReturnValue(0);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('asks again 5 s after the answer', async () => {
        const { get, resource, pass } = setUp();
        await pass(4_900);
        expect(resource()).toEqual(Loadable.result(FIRST));
        expect(get).toHaveBeenCalledTimes(1);

        get.mockReturnValue(of(SECOND));
        await pass(200);

        expect(resource()).toEqual(Loadable.result(SECOND));
    });

    it('asks again when the connection is back', async () => {
        const { get, pass, reconnect } = setUp();
        await pass(100);

        await reconnect();

        expect(get).toHaveBeenCalledTimes(2);
    });

    it('reads a period of the past once', async () => {
        const { get, query, pass } = setUp();
        query.set({ tag: 'WTG01.ActivePower', period: { kind: 'fixed', from: new Date(0), to: new Date(1000) } });
        TestBed.tick();
        await pass(60_000);

        expect(get.mock.calls.filter(([{ period }]) => period.kind === 'fixed')).toHaveLength(1);
    });
});
