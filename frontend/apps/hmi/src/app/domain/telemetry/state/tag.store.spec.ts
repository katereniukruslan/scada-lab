import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NEVER, Subject, throwError, timeout, type Observable } from 'rxjs';

import type { ParseResult } from '../api/tag.schema';
import type { TelemetryStream } from '../api/telemetry-stream';
import { SNAPSHOT_TIMEOUT_MS, TelemetryApi } from '../api/telemetry.api';
import { TELEMETRY_STREAM } from '../api/telemetry.token';
import type { TagDelta, TagSnapshot, TagValue } from '../model/tag';
import { TagStore } from './tag.store';

function tag(name: string, value: number): TagValue {
    return {
        name,
        value,
        unit: 'kW',
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: null,
        receivedTimestamp: null,
    };
}

function change(sequence: number, name: string, value: number): ParseResult<TagDelta> {
    return { ok: true, value: { sequence, tag: tag(name, value) } };
}

/** A fake server: the test decides when the hub connects, what it pushes and what each snapshot request returns. */
function setUp() {
    const connected = new Subject<void>();
    const changes = new Subject<ParseResult<TagDelta>>();
    const snapshots: Subject<TagSnapshot>[] = [];
    const liveness = signal<'live' | 'interrupted'>('live');
    const stream: TelemetryStream = { liveness, connected, messages: changes };
    const api = {
        getSnapshot: (): Observable<TagSnapshot> => {
            const answer = new Subject<TagSnapshot>();
            snapshots.push(answer);

            return answer;
        },
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: TelemetryApi, useValue: api },
            { provide: TELEMETRY_STREAM, useValue: stream },
        ],
    });
    const store = TestBed.inject(TagStore);
    const values = () => store.tags().map((t) => `${t.name}=${String(t.value)}`);

    return { store, connected, changes, snapshots, values, liveness };
}

describe('TagStore (ADR-0006)', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('waits for the connection, then requests a snapshot and applies changes newer than it', () => {
        const { store, connected, changes, snapshots, values } = setUp();
        expect(store.isLoading()).toBe(true);
        expect(snapshots).toHaveLength(0);

        connected.next();
        changes.next(change(11, 'WTG01.ActivePower', 110)); // arrives before the snapshot answer
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG02.ActivePower', 200), tag('WTG01.ActivePower', 100)] });

        expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=200']); // also sorted by name
        changes.next(change(12, 'WTG02.ActivePower', 220));
        expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=220']);
    });

    it('after a lost change, requests a new snapshot and keeps the last values meanwhile', () => {
        const { connected, changes, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

        changes.next(change(12, 'WTG01.ActivePower', 120)); // 11 is missing

        expect(snapshots).toHaveLength(2);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        snapshots[1]?.next({ sequence: 12, tags: [tag('WTG01.ActivePower', 120)] });
        expect(values()).toEqual(['WTG01.ActivePower=120']);
    });

    it('distinguishes an empty snapshot from loading and a lost connection', () => {
        const { store, connected, snapshots, liveness } = setUp();
        expect(store.hasData()).toBe(false);
        expect(store.isLive()).toBe(false);
        liveness.set('interrupted');
        expect(store.error()).toBe('The SCADA server does not answer.');
        expect(store.isLoading()).toBe(false);
        liveness.set('live');
        connected.next();
        snapshots[0]?.next({ sequence: 0, tags: [] });
        expect(store.hasData()).toBe(true);
        expect(store.isLoading()).toBe(false);
        expect(store.isLive()).toBe(true);
        expect(store.tags()).toEqual([]);
        liveness.set('interrupted');
        expect(store.isLive()).toBe(false);
        expect(store.hasData()).toBe(true);
    });

    it('keeps stale tags and the error until a retry restores a continuous sequence', () => {
        vi.useFakeTimers();
        const { store, connected, changes, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });
        connected.next();
        expect(store.isLive()).toBe(false);
        snapshots[1]?.error(new HttpErrorResponse({ status: 503 }));
        changes.next(change(12, 'WTG01.ActivePower', 120));
        expect(store.error()).toBe('The SCADA server does not answer.');
        expect(store.isLive()).toBe(false);
        expect(store.hasData()).toBe(true);
        expect(store.isLoading()).toBe(false);
        expect(store.sequence()).toBe(10);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        vi.advanceTimersByTime(5_000);
        snapshots[2]?.next({ sequence: 11, tags: [tag('WTG01.ActivePower', 110)] });
        expect(store.error()).toBeNull();
        expect(store.isLive()).toBe(true);
        expect(store.sequence()).toBe(12);
        expect(values()).toEqual(['WTG01.ActivePower=120']);
    });

    it('starts over on every reconnect', () => {
        const { connected, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

        connected.next();

        expect(snapshots).toHaveLength(2);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
    });

    it('starts over on a message that does not match the contract', () => {
        const { connected, changes, snapshots } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [] });

        changes.next({ ok: false, error: 'tag.quality: invalid option' });

        expect(snapshots).toHaveLength(2);
    });

    it('says what failed and retries the snapshot after 5 s', () => {
        vi.useFakeTimers();
        const connected = new Subject<void>();
        let requests = 0;
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: TelemetryApi,
                    useValue: {
                        getSnapshot: () => {
                            requests++;

                            return throwError(() => new HttpErrorResponse({ status: 502 }));
                        },
                    },
                },
                {
                    provide: TELEMETRY_STREAM,
                    useValue: { liveness: signal('live'), connected, messages: new Subject() },
                },
            ],
        });
        const store = TestBed.inject(TagStore);

        connected.next();

        expect(store.error()).toBe('The SCADA server does not answer.');
        vi.advanceTimersByTime(5_000);
        expect(requests).toBe(2);
    });

    it('says the server does not answer when it never answers the snapshot (S-07, ADR-0025)', () => {
        vi.useFakeTimers();
        const connected = new Subject<void>();
        TestBed.configureTestingModule({
            providers: [
                // A server that accepts the request and never answers; TelemetryApi's own spec checks its 5 s limit.
                {
                    provide: TelemetryApi,
                    useValue: { getSnapshot: () => NEVER.pipe(timeout({ first: SNAPSHOT_TIMEOUT_MS })) },
                },
                {
                    provide: TELEMETRY_STREAM,
                    useValue: { liveness: signal('live'), connected, messages: new Subject() },
                },
            ],
        });
        const store = TestBed.inject(TagStore);
        connected.next();

        vi.advanceTimersByTime(SNAPSHOT_TIMEOUT_MS - 1);
        expect(store.isLoading()).toBe(true);

        vi.advanceTimersByTime(1);
        expect(store.error()).toBe('The SCADA server does not answer.');
    });

    it('names the status when the server answers with an error', () => {
        const { store, connected, snapshots } = setUp();
        connected.next();

        snapshots[0]?.error(new HttpErrorResponse({ status: 500 }));

        expect(store.error()).toBe('The SCADA server answered with HTTP 500.');
    });
});
