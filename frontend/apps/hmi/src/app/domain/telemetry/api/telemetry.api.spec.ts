import { TestBed } from '@angular/core/testing';

import { NEVER, TimeoutError } from 'rxjs';

import { TelemetryService } from '@scadalab/api/telemetry';

import { SNAPSHOT_TIMEOUT_MS, TelemetryApi } from './telemetry.api';

describe('TelemetryApi (ADR-0025)', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('gives up on a snapshot the server never answers, after 5 s and not before', () => {
        vi.useFakeTimers();
        TestBed.configureTestingModule({
            providers: [TelemetryApi, { provide: TelemetryService, useValue: { getTags: () => NEVER } }],
        });
        const errors: unknown[] = [];
        TestBed.inject(TelemetryApi)
            .getSnapshot()
            .subscribe({ error: (error: unknown) => errors.push(error) });

        vi.advanceTimersByTime(SNAPSHOT_TIMEOUT_MS - 1);
        expect(errors).toEqual([]);

        vi.advanceTimersByTime(1);
        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(TimeoutError);
    });
});
