import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { of, Subject, throwError, type Observable } from 'rxjs';

import { StationLayoutApi } from '../api/station-layout.api';
import type { StationLayout } from '../model/station-layout';
import { StationLayoutStore } from './station-layout.store';

const LAYOUT: StationLayout = {
    feeders: [{ id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] }],
};

function load(answer: Observable<StationLayout>) {
    TestBed.configureTestingModule({
        providers: [{ provide: StationLayoutApi, useValue: { get: () => answer } }],
    });

    return TestBed.inject(StationLayoutStore);
}

describe('StationLayoutStore', () => {
    it('is loading from the request to the answer', () => {
        const answer = new Subject<StationLayout>();
        const store = load(answer);
        expect(store.isLoading()).toBe(true);

        answer.next(LAYOUT);
        expect(store.isLoading()).toBe(false);
    });

    it('has the feeders once the server answered', () => {
        const store = load(of(LAYOUT));

        expect(store.feeders()).toEqual(LAYOUT.feeders);
        expect(store.error()).toBeNull();
    });

    it('says why there is no layout', () => {
        const store = load(throwError(() => new HttpErrorResponse({ status: 503 })));

        expect(store.isLoading()).toBe(false);
        expect(store.layout()).toBeNull();
        expect(store.error()).toBe('The SCADA server does not answer.');
    });
});
