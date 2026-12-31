import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NEVER, Subject, type Observable } from 'rxjs';

import { provideFake } from '../../../../testing';
import type { ParseResult } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { ALARMS_STREAM, type AlarmsStream } from '../api/alarms-stream';
import { AlarmsApi } from '../api/alarms.api';
import type { Alarm, AlarmList, AlarmState } from '../model/alarm';
import { AlarmsStore } from './alarms.store';

const ALARM: Alarm = {
    id: 'WTG05.OverPower',
    subject: 'WTG05',
    condition: 'AboveMaximum',
    priority: 'High',
    state: 'Unacknowledged',
    number: 1,
    raisedAt: new Date(0),
    endedAt: null,
};

function list(sequence: number, state: AlarmState | null = 'Unacknowledged', number = 1): AlarmList {
    return { sequence, alarms: state === null ? [] : [{ ...ALARM, state, number }] };
}

function setUp() {
    const connected = new Subject<void>();
    const messages = new Subject<ParseResult<AlarmList>>();
    const connection = signal<'connected' | 'disconnected'>('connected');
    const stream: AlarmsStream = { state: connection, connected, messages, logWritten: NEVER };
    const lists: Subject<AlarmList>[] = [];
    const acknowledged: Subject<void>[] = [];
    const reported: unknown[] = [];

    function open<TAnswer>(requests: Subject<TAnswer>[]): Observable<TAnswer> {
        const answer = new Subject<TAnswer>();
        requests.push(answer);

        return answer;
    }
    TestBed.configureTestingModule({
        providers: [
            AlarmsStore,
            provideFake(ErrorHandler, { handleError: (error: unknown) => reported.push(error) }),
            provideFake(AlarmsApi, { getList: () => open(lists), acknowledge: () => open(acknowledged) }),
            provideFake(ALARMS_STREAM, stream),
        ],
    });
    const store = TestBed.inject(AlarmsStore);

    return {
        store,
        connected,
        connection,
        lists,
        acknowledged,
        reported,
        send: (value: AlarmList) => {
            messages.next({ ok: true, value });
        },
        sendWrong: () => {
            messages.next({ ok: false, error: 'alarms.0.state' });
        },
        states: () => Loadable.lastKnownOr(store.alarms(), []).map(({ state, number }) => `${state} ${String(number)}`),
        state: () => store.alarms().state,
    };
}

describe('AlarmsStore (ADR-0043)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('knows nothing before the first list: not the same as no alarms', () => {
        const { store, connected, lists } = setUp();
        connected.next();
        expect([store.alarms(), store.counts()]).toEqual([Loadable.loading, Loadable.loading]);

        lists[0]?.next(list(3, null));

        expect(store.alarms()).toEqual({ state: 'result', value: [] });
        expect(store.counts()).toMatchObject({ state: 'result', value: { High: { all: 0 } } });
    });

    it('takes the newer list, whichever way it came', () => {
        const { connected, lists, send, states } = setUp();
        connected.next();
        send(list(5, 'Acknowledged'));

        lists[0]?.next(list(4));

        expect(states()).toEqual(['Acknowledged 1']);
    });

    it('after a lost connection shows the old list as old and takes the new one, though a restarted server counts from 1', () => {
        const { connected, connection, lists, states, state } = setUp();
        connected.next();
        lists[0]?.next(list(40));
        connection.set('disconnected');
        expect(state()).toBe('stale');
        expect(states()).toEqual(['Unacknowledged 1']);

        connection.set('connected');
        connected.next();
        expect(state()).toBe('stale');
        lists[1]?.next(list(1, 'Acknowledged'));

        expect(states()).toEqual(['Acknowledged 1']);
        expect(state()).toBe('result');
    });

    it('asks again after a failure, e.g. the 503 of a server that has just started', async () => {
        const { store, connected, lists, state } = setUp();
        connected.next();
        lists[0]?.error(new HttpErrorResponse({ status: 503 }));
        expect(store.alarms()).toEqual({ state: 'error', error: 'The SCADA server does not answer.' });

        await vi.advanceTimersByTimeAsync(2_000);
        lists[1]?.next(list(1));

        expect(state()).toBe('result');
    });

    it('does not hide a message it cannot read, and the next good one makes up for it', () => {
        const { store, connected, lists, reported, send, sendWrong, states, state } = setUp();
        connected.next();
        lists[0]?.next(list(1));

        sendWrong();
        expect(store.alarms()).toMatchObject({
            state: 'stale',
            error: 'The SCADA server sent data this page does not understand. Reload the page.',
        });
        expect(reported).toHaveLength(1);

        send(list(3, 'Acknowledged'));
        expect(state()).toBe('result');
        expect(states()).toEqual(['Acknowledged 1']);
    });

    it('LIVE-1: takes no answer that was on its way when a message could not be read', () => {
        const { connected, lists, send, sendWrong, states, state } = setUp();
        connected.next();
        send(list(105, 'Acknowledged'));
        sendWrong();

        lists[0]?.next(list(103));

        expect(state()).toBe('stale');
        expect(states()).toEqual(['Acknowledged 1']);
    });

    it('is acknowledging from the click until the list shows it, not only until the server answers', () => {
        const { store, connected, lists, acknowledged, send, states } = setUp();
        connected.next();
        lists[0]?.next(list(1));

        store.acknowledge(ALARM);
        acknowledged[0]?.next();
        acknowledged[0]?.complete();
        expect(store.isBeingAcknowledged(ALARM)).toBe(true);
        expect(states()).toEqual(['Unacknowledged 1']);

        send(list(2, 'Acknowledged'));
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
    });

    it('CMD-1: never sends an acknowledgement again by itself: nobody knows whether it arrived', async () => {
        const { store, connected, lists, acknowledged, send } = setUp();
        connected.next();
        lists[0]?.next(list(1));

        store.acknowledge(ALARM);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(store.acknowledgeError()).not.toBeNull();
        connected.next();
        send(list(2));
        await vi.advanceTimersByTimeAsync(60_000);

        expect(acknowledged).toHaveLength(1);
    });

    it('says why an acknowledgement was refused, until the next one', () => {
        const { store, connected, lists, acknowledged, send } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        store.acknowledge(ALARM);
        send(list(2, 'Unacknowledged', 2));

        acknowledged[0]?.error(new HttpErrorResponse({ status: 409 }));

        expect(store.acknowledgeError()).toBe('WTG05: the alarm has changed since. Look at it again.');
        const raisedAgain = { ...ALARM, number: 2 };
        expect(store.isBeingAcknowledged(raisedAgain)).toBe(false);
        store.acknowledge(raisedAgain);
        expect(store.acknowledgeError()).toBeNull();
    });

    it('lets the operator try again when the server does not answer', async () => {
        const { store, connected, lists } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        store.acknowledge(ALARM);

        await vi.advanceTimersByTimeAsync(6_000);

        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(store.acknowledgeError()).toBe('WTG05: not acknowledged. The SCADA server does not answer.');
    });
});
