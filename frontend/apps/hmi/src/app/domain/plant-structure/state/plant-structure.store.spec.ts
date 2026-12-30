import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, Subject, throwError, type Observable } from 'rxjs';

import { ConnectionStore, type ChannelState } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { PlantStructureApi } from '../api/plant-structure.api';
import type { PlantStructure } from '../model/plant-structure';
import { PlantStructureStore } from './plant-structure.store';

const STRUCTURE: PlantStructure = {
    feeders: [{ id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] }],
};

function setUp(first: Observable<PlantStructure>) {
    const state = signal<ChannelState | null>(null);
    const get = vi.fn(() => first);
    TestBed.configureTestingModule({
        providers: [
            PlantStructureStore,
            { provide: PlantStructureApi, useValue: { get } },
            { provide: ConnectionStore, useValue: { state } },
        ],
    });

    return { store: TestBed.inject(PlantStructureStore), state, get };
}

function load(answer: Observable<PlantStructure>) {
    return setUp(answer).store;
}

function noAnswer(status = 503): Observable<PlantStructure> {
    return throwError(() => new HttpErrorResponse({ status }));
}

describe('PlantStructureStore', () => {
    it('is loading from the request to the answer', () => {
        const answer = new Subject<PlantStructure>();
        const store = load(answer);
        expect(store.structure()).toEqual(Loadable.loading);

        answer.next(STRUCTURE);
        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it('has the feeders once the server answered', () => {
        const store = load(of(STRUCTURE));

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it('says why there is no structure', () => {
        const store = load(noAnswer());

        expect(store.structure()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });
    });

    it('asks again when the connection comes up: the HMI may start before the SCADA', () => {
        const { store, state, get } = setUp(noAnswer());
        get.mockReturnValue(of(STRUCTURE));

        state.set('connected');
        TestBed.tick();

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it('keeps the structure while the server is away', () => {
        const { store, state, get } = setUp(of(STRUCTURE));
        get.mockReturnValue(noAnswer());

        state.set('connected');
        TestBed.tick();

        expect(store.structure()).toEqual({
            state: 'stale',
            last: STRUCTURE,
            error: 'The SCADA server does not answer.',
        });
    });

    describe('without a change of the connection', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it('asks again after a pause and keeps the reason on screen meanwhile', () => {
            const { store, get } = setUp(noAnswer());
            const answer = new Subject<PlantStructure>();
            get.mockReturnValue(answer);

            vi.advanceTimersByTime(1_000);
            expect(get).toHaveBeenCalledTimes(2);
            expect(store.structure()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });

            answer.next(STRUCTURE);
            expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
        });

        it.each([404, 500])('does not repeat a request answered with HTTP %i', (status) => {
            const { get } = setUp(noAnswer(status));

            vi.advanceTimersByTime(60_000);
            expect(get).toHaveBeenCalledTimes(1);
        });
    });
});
