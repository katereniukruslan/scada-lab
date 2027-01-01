import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject, type Observable } from 'rxjs';

import { provideFake } from '../../../../testing';
import type { ParseResult } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { TELEMETRY_STREAM, type TelemetryStream } from '../api/telemetry-stream';
import { TelemetryApi } from '../api/telemetry.api';
import { inNameOrder, TagValue, type TagChanges, type TagSnapshot } from '../model/tag';
import { lastKnownTags } from './last-known-tags';
import { TelemetryStore } from './telemetry.store';

const AT = new Date('2026-12-30T10:00:00Z');

function tag(name: string, value: number): TagValue {
    return TagValue.of({
        name,
        value,
        unit: 'kW',
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

function change(sequence: number, name: string, value: number): ParseResult<TagChanges> {
    return { ok: true, value: { previous: sequence - 1, sequence, changes: [tag(name, value)] } };
}

function setUp() {
    const connected = new Subject<void>();
    const changes = new Subject<ParseResult<TagChanges>>();
    const snapshots: Subject<TagSnapshot>[] = [];
    const connection = signal<'connected' | 'disconnected'>('connected');
    const stream: TelemetryStream = { state: connection, connected, messages: changes };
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
            TelemetryStore,
            provideFake(ErrorHandler, { handleError: (error: unknown) => reported.push(error) }),
            provideFake(TelemetryApi, api),
            provideFake(TELEMETRY_STREAM, stream),
        ],
    });
    const store = TestBed.inject(TelemetryStore);
    const values = () =>
        inNameOrder(lastKnownTags(store.data())).map((t) => `${t.name}=${String(TagValue.lastKnown(t))}`);
    const state = () => store.data().state;
    const error = () => {
        const data = store.data();

        return data.state === 'error' || data.state === 'stale' ? data.error : null;
    };
    const sequence = () => Loadable.lastKnownOr(store.data(), null)?.sequence ?? null;

    return { state, error, sequence, connected, changes, snapshots, values, connection, reported };
}

describe('TelemetryStore (ADR-0006)', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('waits for the connection, then requests a snapshot and applies changes newer than it', () => {
        const { state, connected, changes, snapshots, values } = setUp();
        expect(state()).toBe('loading');
        expect(snapshots).toHaveLength(0);

        connected.next();
        changes.next(change(11, 'WTG01.ActivePower', 110));
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG02.ActivePower', 200), tag('WTG01.ActivePower', 100)] });

        expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=200']);
        changes.next(change(12, 'WTG02.ActivePower', 220));
        expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=220']);
    });

    it('after a lost change, requests a new snapshot and keeps the last values meanwhile', () => {
        const { connected, changes, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

        changes.next(change(12, 'WTG01.ActivePower', 120));

        expect(snapshots).toHaveLength(2);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        snapshots[1]?.next({ sequence: 12, tags: [tag('WTG01.ActivePower', 120)] });
        expect(values()).toEqual(['WTG01.ActivePower=120']);
    });

    it('distinguishes an empty snapshot from loading and a lost connection', () => {
        const { error, state, connected, snapshots, connection, values } = setUp();
        expect(state()).not.toBe('result');
        connection.set('disconnected');
        expect(error()).toBe('The SCADA server does not answer.');
        expect(state()).not.toBe('loading');
        connection.set('connected');
        connected.next();
        snapshots[0]?.next({ sequence: 0, tags: [] });
        expect(state()).not.toBe('loading');
        expect(state()).toBe('result');
        expect(values()).toEqual([]);
        connection.set('disconnected');
        expect(state()).not.toBe('result');
    });

    it('keeps stale tags and the error until the next connection restores a continuous sequence', () => {
        const { sequence, error, state, connected, changes, snapshots, values } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });
        connected.next();
        expect(state()).not.toBe('result');
        snapshots[1]?.error(new HttpErrorResponse({ status: 503 }));
        changes.next(change(12, 'WTG01.ActivePower', 120));
        expect(error()).toBe('The SCADA server does not answer.');
        expect(state()).not.toBe('result');
        expect(state()).not.toBe('loading');
        expect(sequence()).toBe(10);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        connected.next();
        changes.next(change(12, 'WTG01.ActivePower', 120));
        snapshots[2]?.next({ sequence: 11, tags: [tag('WTG01.ActivePower', 110)] });
        expect(error()).toBeNull();
        expect(state()).toBe('result');
        expect(sequence()).toBe(12);
        expect(values()).toEqual(['WTG01.ActivePower=120']);
    });

    it('calls older data stale while a new snapshot is awaited, not loading, and says why when it fails', () => {
        const { state, error, connected, snapshots } = setUp();
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [] });
        expect(state()).toBe('result');

        connected.next();
        expect(state()).toBe('stale');

        snapshots[1]?.error(new HttpErrorResponse({ status: 503 }));
        expect([state(), error()]).toEqual(['stale', 'The SCADA server does not answer.']);
    });

    it('is not loading when the server refused the subscription: no snapshot will be asked for', () => {
        const { state, changes } = setUp();
        expect(state()).toBe('loading');
        expect(state()).not.toBe('stale');

        changes.next({ ok: false, error: 'Subscribe all: refused' });

        expect(state()).not.toBe('loading');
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
        const { error, state, connected, changes, snapshots, values, reported } = setUp();
        const mismatch = 'The SCADA server sent data this page does not understand. Reload the page.';
        connected.next();
        snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });
        expect(state()).toBe('result');

        changes.next({ ok: false, error: 'changes.0.quality: invalid option' });
        changes.next({ ok: false, error: 'changes.0.quality: invalid option' });

        expect(reported).toEqual([
            new Error('A telemetry message does not match the contract: changes.0.quality: invalid option'),
        ]);
        expect(error()).toBe(mismatch);
        expect(values()).toEqual(['WTG01.ActivePower=100']);
        expect(snapshots).toHaveLength(1);

        vi.advanceTimersByTime(5_000);
        snapshots[1]?.next({ sequence: 12, tags: [tag('WTG01.ActivePower', 120)] });
        changes.next(change(13, 'WTG01.ActivePower', 130));

        expect(values()).toEqual(['WTG01.ActivePower=130']);
        expect(error()).toBe(mismatch);
        expect(state()).not.toBe('result');
    });

    it('forgets a contract mismatch on the next connection: the server may be a new one', () => {
        const { error, state, connected, changes, snapshots } = setUp();
        connected.next();
        changes.next({ ok: false, error: 'sequence: expected number' });

        connected.next();
        snapshots[1]?.next({ sequence: 1, tags: [] });

        expect(error()).toBeNull();
        expect(state()).toBe('result');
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

        it('LIVE-4: cancels an overflowing snapshot, backs off and only replays the next attempt', () => {
            const { connected, snapshots, changes, state, sequence, values } = setUp();
            const name = 'WTG01.ActivePower';
            const burst = (first: number) => {
                for (let n = first; n < first + 1000; n++) changes.next(change(n, name, n));
            };
            connected.next();
            snapshots[0]?.next({ sequence: 10, tags: [tag(name, 10)] });
            changes.next(change(12, name, 12));
            burst(13);
            expect(snapshots[1]?.observed).toBe(false);
            snapshots[1]?.next({ sequence: 12, tags: [tag(name, 12)] });
            expect(state()).toBe('stale');
            expect(sequence()).toBe(10);
            expect(values()).toEqual(['WTG01.ActivePower=10']);
            vi.advanceTimersByTime(999);
            expect(snapshots).toHaveLength(2);
            vi.advanceTimersByTime(1);
            expect(snapshots).toHaveLength(3);

            burst(1013);
            vi.advanceTimersByTime(1999);
            expect(snapshots).toHaveLength(3);
            vi.advanceTimersByTime(1);
            expect(snapshots).toHaveLength(4);
            changes.next(change(2013, name, 2013));
            snapshots[3]?.next({ sequence: 2012, tags: [tag(name, 2012)] });
            expect(state()).toBe('result');
            expect(sequence()).toBe(2013);
            expect(values()).toEqual(['WTG01.ActivePower=2013']);
            vi.advanceTimersByTime(30_000);
            expect(snapshots).toHaveLength(4);
        });

        it('LIVE-4: reconnect cancels the overflow retry and accepts a restarted server sequence', () => {
            const { connected, snapshots, changes, state, sequence } = setUp();
            connected.next();
            for (let n = 1; n <= 129; n++) changes.next(change(n, 'WTG01.ActivePower', n));
            expect(state()).toBe('error');
            connected.next();
            snapshots[1]?.next({ sequence: 1, tags: [] });
            vi.advanceTimersByTime(10_000);
            expect(snapshots).toHaveLength(2);
            expect(sequence()).toBe(1);
            expect(state()).toBe('result');
        });

        it('asks again after a growing pause while the connection is live, and says what is wrong all the time', () => {
            const { error, state, connected, snapshots, values } = setUp();
            connected.next();

            snapshots[0]?.error(unavailable);
            vi.advanceTimersByTime(1_000);
            expect(snapshots).toHaveLength(2);
            expect(error()).toBe('The SCADA server does not answer.');
            expect(state()).not.toBe('loading');

            snapshots[1]?.error(unavailable);
            vi.advanceTimersByTime(1_900);
            expect(snapshots).toHaveLength(2);
            vi.advanceTimersByTime(100);
            expect(snapshots).toHaveLength(3);

            snapshots[2]?.next({ sequence: 1, tags: [tag('WTG01.ActivePower', 100)] });
            expect(error()).toBeNull();
            expect(state()).toBe('result');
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
            const { error, connected, snapshots } = setUp();
            connected.next();

            snapshots[0]?.error(new HttpErrorResponse({ status: 404 }));
            vi.advanceTimersByTime(600_000);

            expect(snapshots).toHaveLength(1);
            expect(error()).toBe('The SCADA server answered with HTTP 404.');
        });

        it('asks for nothing while the connection is lost: the next connection starts over', () => {
            const { connected, snapshots, connection } = setUp();
            connected.next();
            connection.set('disconnected');
            snapshots[0]?.error(unavailable);
            vi.advanceTimersByTime(600_000);
            expect(snapshots).toHaveLength(1);

            connection.set('connected');
            connected.next();
            expect(snapshots).toHaveLength(2);
        });

        it('forgets a planned attempt when a new connection has already asked', () => {
            const { state, connected, snapshots } = setUp();
            connected.next();
            snapshots[0]?.error(unavailable);

            connected.next();
            snapshots[1]?.next({ sequence: 1, tags: [] });
            vi.advanceTimersByTime(600_000);

            expect(snapshots).toHaveLength(2);
            expect(state()).toBe('result');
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

    it('says the server does not answer when the connection is lost while a snapshot is awaited (S-07, ADR-0025)', () => {
        const { error, state, connected, snapshots, connection } = setUp();
        connected.next();
        expect(state()).toBe('loading');

        connection.set('disconnected');
        expect(error()).toBe('The SCADA server does not answer.');

        connection.set('connected');
        connected.next();
        snapshots[1]?.next({ sequence: 1, tags: [] });
        expect(error()).toBeNull();
        expect(state()).toBe('result');
    });
});
