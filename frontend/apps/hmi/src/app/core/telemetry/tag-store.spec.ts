import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { TagSnapshot } from '@scadalab/domain/telemetry';
import { type Observable, of, throwError } from 'rxjs';
import { TelemetryApi } from './api/telemetry-api';
import { TagStore } from './tag-store';

function storeWith(snapshot: () => Observable<TagSnapshot>): TagStore {
  TestBed.configureTestingModule({ providers: [{ provide: TelemetryApi, useValue: { getSnapshot: snapshot } }] });
  return TestBed.inject(TagStore);
}

const tag = (name: string) =>
  ({
    name,
    value: 1,
    unit: 'kW',
    quality: 'Good',
    reason: 'None',
    sourceTimestamp: null,
    receivedTimestamp: null,
  }) as const;

describe('TagStore', () => {
  it('holds the snapshot, tags sorted by name', () => {
    const store = storeWith(() => of({ sequence: 7, tags: [tag('WTG01.WindSpeed'), tag('WTG01.ActivePower')] }));

    store.load();

    expect(store.state().status).toBe('ready');
    expect(store.tags().map((t) => t.name)).toEqual(['WTG01.ActivePower', 'WTG01.WindSpeed']);
  });

  it.each([0, 502, 504])('says the server does not answer for HTTP %i (no response, or a proxy got none)', (status) => {
    const store = storeWith(() => throwError(() => new HttpErrorResponse({ status })));

    store.load();

    expect(store.state()).toEqual({ status: 'error', message: 'The SCADA server does not answer.' });
    expect(store.tags()).toEqual([]);
  });

  it('names the status when the server answers with an error', () => {
    const store = storeWith(() => throwError(() => new HttpErrorResponse({ status: 500 })));

    store.load();

    expect(store.state()).toEqual({ status: 'error', message: 'The SCADA server answered with HTTP 500.' });
  });
});
