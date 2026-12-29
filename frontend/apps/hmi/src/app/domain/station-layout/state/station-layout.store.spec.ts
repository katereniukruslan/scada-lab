import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, Subject, throwError, type Observable } from 'rxjs';

import { ConnectionStore, type ChannelState } from '../../../core/channels';
import { LOADING, result } from '../../../core/loadable';
import { StationLayoutApi } from '../api/station-layout.api';
import type { StationLayout } from '../model/station-layout';
import { StationLayoutStore } from './station-layout.store';

const LAYOUT: StationLayout = {
    feeders: [{ id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] }],
};

function setUp(first: Observable<StationLayout>) {
    const state = signal<ChannelState | null>(null);
    const get = vi.fn(() => first);
    TestBed.configureTestingModule({
        providers: [
            StationLayoutStore,
            { provide: StationLayoutApi, useValue: { get } },
            { provide: ConnectionStore, useValue: { state } },
        ],
    });

    return { store: TestBed.inject(StationLayoutStore), state, get };
}

function load(answer: Observable<StationLayout>) {
    return setUp(answer).store;
}

function noAnswer(status = 503): Observable<StationLayout> {
    return throwError(() => new HttpErrorResponse({ status }));
}

describe('StationLayoutStore', () => {
    it('is loading from the request to the answer', () => {
        const answer = new Subject<StationLayout>();
        const store = load(answer);
        expect(store.layout()).toEqual(LOADING);

        answer.next(LAYOUT);
        expect(store.layout()).toEqual(result(LAYOUT));
    });

    it('has the feeders once the server answered', () => {
        const store = load(of(LAYOUT));

        expect(store.layout()).toEqual(result(LAYOUT));
    });

    it('says why there is no layout', () => {
        const store = load(noAnswer());

        expect(store.layout()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });
    });

    it('asks again when the link comes up: the HMI may start before the SCADA', () => {
        const { store, state, get } = setUp(noAnswer());
        get.mockReturnValue(of(LAYOUT));

        state.set('connected');
        TestBed.tick();

        expect(store.layout()).toEqual(result(LAYOUT));
    });

    it('keeps the layout while the server is away', () => {
        const { store, state, get } = setUp(of(LAYOUT));
        get.mockReturnValue(noAnswer());

        state.set('connected');
        TestBed.tick();

        expect(store.layout()).toEqual({ state: 'stale', value: LAYOUT, error: 'The SCADA server does not answer.' });
    });

    describe('without a change of the link', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it('asks again after a pause and keeps the reason on screen meanwhile', () => {
            const { store, get } = setUp(noAnswer());
            const answer = new Subject<StationLayout>();
            get.mockReturnValue(answer);

            vi.advanceTimersByTime(1_000);
            expect(get).toHaveBeenCalledTimes(2);
            expect(store.layout()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });

            answer.next(LAYOUT);
            expect(store.layout()).toEqual(result(LAYOUT));
        });

        it.each([404, 500])('does not repeat a request answered with HTTP %i', (status) => {
            const { get } = setUp(noAnswer(status));

            vi.advanceTimersByTime(60_000);
            expect(get).toHaveBeenCalledTimes(1);
        });
    });
});
