import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { of, Subject, throwError, type Observable } from 'rxjs';

import { CONNECTION_RESTORED } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { PlantStructureApi } from '../api/plant-structure.api';
import type { PlantStructure } from '../model/plant-structure';
import { PlantStructureStore } from './plant-structure.store';

const STRUCTURE: PlantStructure = {
    feeders: [{ id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] }],
};

async function setUp(first: Observable<PlantStructure>) {
    const restored = new Subject<void>();
    const get = vi.fn(() => first);
    TestBed.configureTestingModule({
        providers: [
            PlantStructureStore,
            { provide: PlantStructureApi, useValue: { get } },
            { provide: CONNECTION_RESTORED, useValue: restored },
        ],
    });
    const store = TestBed.inject(PlantStructureStore);
    const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
    await pass(0);

    return {
        store,
        get,
        pass,
        restore: async () => {
            restored.next();
            await pass(0);
        },
    };
}

function noAnswer(status = 503): Observable<PlantStructure> {
    return throwError(() => new HttpErrorResponse({ status }));
}

describe('PlantStructureStore', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('is loading from the request to the answer', async () => {
        const answer = new Subject<PlantStructure>();
        const { store, pass } = await setUp(answer);
        expect(store.structure()).toEqual(Loadable.loading);

        answer.next(STRUCTURE);
        await pass(0);

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it('asks once while nothing happens: the plant is not rebuilt during a shift', async () => {
        const { store, get, pass } = await setUp(of(STRUCTURE));
        await pass(600_000);

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
        expect(get).toHaveBeenCalledTimes(1);
    });

    it('asks again when the connection comes up: the HMI may start before the SCADA', async () => {
        const { store, get, restore } = await setUp(noAnswer());
        expect(store.structure()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });
        get.mockReturnValue(of(STRUCTURE));

        await restore();

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it('keeps the structure while the server is away', async () => {
        const { store, get, restore } = await setUp(of(STRUCTURE));
        get.mockReturnValue(noAnswer());

        await restore();

        expect(store.structure()).toEqual({
            state: 'stale',
            last: STRUCTURE,
            error: 'The SCADA server does not answer.',
        });
    });

    it('recovers by itself without a change of the connection', async () => {
        const { store, get, pass } = await setUp(noAnswer());
        get.mockReturnValue(of(STRUCTURE));

        await pass(10_000);

        expect(store.structure()).toEqual(Loadable.result(STRUCTURE));
    });

    it.each([404, 500])('does not repeat a request answered with HTTP %i', async (status) => {
        const { get, pass } = await setUp(noAnswer(status));
        await pass(60_000);

        expect(get).toHaveBeenCalledTimes(1);
    });
});
