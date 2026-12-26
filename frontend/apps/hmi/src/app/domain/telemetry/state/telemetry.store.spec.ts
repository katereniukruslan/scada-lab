import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject, type Observable } from 'rxjs';

import type { ParseResult } from '../api/tag.schema';
import type { TelemetryStream } from '../api/telemetry-stream';
import { TelemetryApi } from '../api/telemetry.api';
import { TELEMETRY_STREAM } from '../api/telemetry.token';
import type { TagChanges, TagSnapshot, TagValue } from '../model/tag';
import { TelemetryStore } from './telemetry.store';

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

function change(sequence: number, name: string, value: number): ParseResult<TagChanges> {
    return { ok: true, value: { previous: sequence - 1, sequence, changes: [tag(name, value)] } };
}

/** A fake server: the test decides when the hub connects, what it pushes and what each snapshot request returns. */
function setUp() {
    const connected = new Subject<void>();
    const changes = new Subject<ParseResult<TagChanges>>();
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
    const reported: unknown[] = [];
    TestBed.configureTestingModule({
        providers: [
            { provide: ErrorHandler, useValue: { handleError: (error: unknown) => reported.push(error) } },
            { provide: TelemetryApi, useValue: api },
            { provide: TELEMETRY_STREAM, useValue: stream },
        ],
    });
    const store = TestBed.inject(TelemetryStore);
    const values = () => store.tags().map((t) => `${t.name}=${String(t.value)}`);

    return { store, connected, changes, snapshots, values, liveness, reported };
}

describe('TelemetryStore (ADR-0006)', () => {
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

    it('keeps stale tags and the error until the next connection restores a continuous sequence', () => {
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
        connected.next();
        changes.next(change(12, 'WTG01.ActivePower', 120));
        snapshots[2]?.next({ sequence: 11, tags: [tag('WTG01.ActivePower', 110)] });
        expect(store.error()).toBeNull();
        expect(store.isLive()).toBe(true);
        expect(store.sequence()).toBe(12);
        expect(values()).toEqual(['WTG01.ActivePower=120']);
    });

    it('is loading while a snapshot is awaited, also with older data on screen, and not after a failure', () => {
        const { store, connected, snapshots } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [] });
        expect(store.isLoading()).toBe(false);

        connected.next();
        expect(store.isLoading()).toBe(true);
        expect(store.hasData()).toBe(true);
        expect(store.isStale()).toBe(true);

        snapshots[1]?.error(new HttpErrorResponse({ status: 503 }));
        expect(store.isLoading()).toBe(false);
    });

    it('is not loading when the server refused the subscription: no snapshot will be asked for', () => {
        const { store, changes } = setUp();
        expect(store.isLoading()).toBe(true);
        expect(store.isStale()).toBe(false);

        changes.next({ ok: false, error: 'Subscribe all: refused' });

        expect(store.isLoading()).toBe(false);
    });

    it('starts over on every reconnect', () => {
        const { connected, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

        connected.next();

        expect(snapshots).toHaveLength(2);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
    });

    it('reports a message that does not match the contract and never calls the values live', () => {
        vi.useFakeTimers();
        const { store, connected, changes, snapshots, values, reported } = setUp();
        const mismatch = 'The SCADA server sent data this page does not understand. Reload the page.';
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });
        expect(store.isLive()).toBe(true);

        changes.next({ ok: false, error: 'changes.0.quality: invalid option' });
        changes.next({ ok: false, error: 'changes.0.quality: invalid option' });

        expect(reported).toEqual([
            new Error('A telemetry message does not match the contract: changes.0.quality: invalid option'), // once
        ]);
        expect(store.error()).toBe(mismatch);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        expect(snapshots).toHaveLength(1); // not a request per message

        vi.advanceTimersByTime(5_000);
        snapshots[1]?.next({ sequence: 12, tags: [tag('WTG01.ActivePower', 120)] });
        changes.next(change(13, 'WTG01.ActivePower', 130)); // the stream is still read

        expect(values()).toEqual(['WTG01.ActivePower=130']);
        expect(store.error()).toBe(mismatch);
        expect(store.isLive()).toBe(false);
    });

    it('forgets a contract mismatch on the next connection: the server may be a new one', () => {
        const { store, connected, changes, snapshots } = setUp();
        connected.next();
        changes.next({ ok: false, error: 'sequence: expected number' });

        connected.next();
        snapshots[1]?.next({ sequence: 1, tags: [] });

        expect(store.error()).toBeNull();
        expect(store.isLive()).toBe(true);
    });

    describe('when a snapshot fails (ADR-0025)', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.spyOn(Math, 'random').mockReturnValue(1);
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        const unavailable = new HttpErrorResponse({ status: 503 });

        it('asks again after a growing pause while the link is live, and says what is wrong all the time', () => {
            const { store, connected, snapshots, values } = setUp();
            connected.next();

            snapshots[0]?.error(unavailable);
            vi.advanceTimersByTime(1_000);
            expect(snapshots).toHaveLength(2);
            expect(store.error()).toBe('The SCADA server does not answer.'); // no flicker with every attempt
            expect(store.isLoading()).toBe(false);

            snapshots[1]?.error(unavailable);
            vi.advanceTimersByTime(1_900);
            expect(snapshots).toHaveLength(2);
            vi.advanceTimersByTime(100);
            expect(snapshots).toHaveLength(3);

            snapshots[2]?.next({ sequence: 1, tags: [tag('WTG01.ActivePower', 100)] });
            expect(store.error()).toBeNull();
            expect(store.isLive()).toBe(true);
            expect(values()).toEqual(['WTG01.ActivePower=100']);
        });

        it('applies the changes that came during the next attempt', () => {
            const { connected, changes, snapshots, values } = setUp();
            connected.next();
            snapshots[0]?.error(unavailable);
            vi.advanceTimersByTime(1_000);

            changes.next(change(11, 'WTG01.ActivePower', 110));
            snapshots[1]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

            expect(values()).toEqual(['WTG01.ActivePower=110']);
        });

        it('does not repeat a request the server calls wrong', () => {
            const { store, connected, snapshots } = setUp();
            connected.next();

            snapshots[0]?.error(new HttpErrorResponse({ status: 404 }));
            vi.advanceTimersByTime(600_000);

            expect(snapshots).toHaveLength(1);
            expect(store.error()).toBe('The SCADA server answered with HTTP 404.');
        });

        it('asks for nothing while the link is lost: the next connection starts over', () => {
            const { connected, snapshots, liveness } = setUp();
            connected.next();
            liveness.set('interrupted');
            snapshots[0]?.error(unavailable);
            vi.advanceTimersByTime(600_000);
            expect(snapshots).toHaveLength(1);

            liveness.set('live');
            connected.next();
            expect(snapshots).toHaveLength(2);
        });

        it('forgets a planned attempt when a new connection has already asked', () => {
            const { store, connected, snapshots } = setUp();
            connected.next();
            snapshots[0]?.error(unavailable);

            connected.next();
            snapshots[1]?.next({ sequence: 1, tags: [] });
            vi.advanceTimersByTime(600_000);

            expect(snapshots).toHaveLength(2);
            expect(store.isLive()).toBe(true);
        });

        it('asks less and less often when messages keep failing the contract', () => {
            const { connected, changes, snapshots } = setUp();
            connected.next();
            snapshots[0]?.next({ sequence: 1, tags: [] });
            const pauses = [1_000, 2_000, 4_000].map((pause, index) => {
                changes.next({ ok: false, error: 'sequence: expected number' });
                vi.advanceTimersByTime(pause - 1);
                const early = snapshots.length;
                vi.advanceTimersByTime(1);
                snapshots[index + 1]?.next({ sequence: index + 2, tags: [] });

                return [early, snapshots.length];
            });

            expect(pauses).toEqual([
                [1, 2],
                [2, 3],
                [3, 4],
            ]);
        });
    });

    it('says the server does not answer when the link is lost while a snapshot is awaited (S-07, ADR-0025)', () => {
        const { store, connected, snapshots, liveness } = setUp();
        connected.next();
        expect(store.isLoading()).toBe(true); // the request itself has no time limit

        liveness.set('interrupted');
        expect(store.error()).toBe('The SCADA server does not answer.');

        liveness.set('live');
        connected.next();
        snapshots[1]?.next({ sequence: 1, tags: [] });
        expect(store.error()).toBeNull();
        expect(store.isLive()).toBe(true);
    });

    it('names the status when the server answers with an error', () => {
        const { store, connected, snapshots } = setUp();
        connected.next();

        snapshots[0]?.error(new HttpErrorResponse({ status: 500 }));

        expect(store.error()).toBe('The SCADA server answered with HTTP 500.');
    });
});
