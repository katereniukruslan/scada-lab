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
    if (state === null) return { sequence, alarms: [] };

    const alarm: Alarm =
        state === 'ReturnedUnacknowledged'
            ? { ...ALARM, state, number, endedAt: new Date(1000) }
            : { ...ALARM, state, number, endedAt: null };

    return { sequence, alarms: [alarm] };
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

    it('LIVE-1, CMD-3: recovers a silent stream by reading the list after an unreadable push', () => {
        const { store, connected, lists, sendWrong, state, states } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        sendWrong();
        expect(store.canAcknowledge(ALARM)).toBe(false);
        vi.advanceTimersByTime(1_000);
        expect(lists).toHaveLength(2);
        lists[1]?.next(list(2, 'Acknowledged'));
        expect(state()).toBe('result');
        expect(states()).toEqual(['Acknowledged 1']);
        expect(store.canAcknowledge(ALARM)).toBe(false);
    });

    it('LIVE-1: invalid pushes share a deadline and invalidate a recovery read already in flight', () => {
        const { connected, lists, sendWrong, state } = setUp();
        connected.next();
        sendWrong();
        expect(lists[0]?.observed).toBe(false);
        for (let i = 0; i < 4; i++) {
            vi.advanceTimersByTime(100);
            sendWrong();
        }
        vi.advanceTimersByTime(600);
        expect(lists).toHaveLength(2);
        sendWrong();
        expect(lists[1]?.observed).toBe(false);
        vi.advanceTimersByTime(999);
        expect(lists).toHaveLength(2);
        vi.advanceTimersByTime(1_001);
        lists[2]?.next(list(3));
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
        vi.advanceTimersByTime(2_000);
        expect(lists).toHaveLength(1);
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

    it('CMD-3, CMD-2: checks freshness, occurrence and pending commands again at dispatch', () => {
        const { store, connection, connected, acknowledged, send, sendWrong } = setUp();
        store.acknowledge(ALARM);
        send(list(1));
        connection.set('disconnected');
        store.acknowledge(ALARM);
        connection.set('connected');
        connected.next();
        store.acknowledge(ALARM);
        send(list(2, 'Unacknowledged', 2));
        store.acknowledge(ALARM);
        send(list(3, 'Acknowledged'));
        store.acknowledge(ALARM);
        send(list(4));
        sendWrong();
        store.acknowledge(ALARM);
        expect(acknowledged).toHaveLength(0);

        send(list(5, 'ReturnedUnacknowledged'));
        store.acknowledge(ALARM);
        store.acknowledge(ALARM);
        expect(acknowledged).toHaveLength(1);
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

    it('CMD-1, CMD-2: recovers a missing push with a list read and keeps the command pending during it', async () => {
        const { store, lists, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.complete();
        await vi.advanceTimersByTimeAsync(4_999);
        expect(lists).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1);
        expect(lists).toHaveLength(1);
        store.acknowledge(ALARM);
        expect(store.isBeingAcknowledged(ALARM)).toBe(true);
        lists[0]?.next(list(2, 'Acknowledged'));
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        await vi.advanceTimersByTimeAsync(10_000);
        expect(store.acknowledgeError()).toBeNull();
        expect(acknowledged).toHaveLength(1);
    });

    it('CMD-1: a confirming push before the deadline avoids a recovery read', async () => {
        const { store, lists, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.complete();
        send(list(2, 'Acknowledged'));
        await vi.advanceTimersByTimeAsync(10_000);
        expect(lists).toHaveLength(0);
        expect(store.acknowledgeError()).toBeNull();
    });

    it('CMD-2: bounds the wait even if the recovery list still shows the occurrence', async () => {
        const { store, lists, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.complete();
        await vi.advanceTimersByTimeAsync(5_000);
        lists[0]?.next(list(1));
        await vi.advanceTimersByTimeAsync(5_000);
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(store.acknowledgeError()).toContain('has not confirmed');
        expect(acknowledged).toHaveLength(1);
        send(list(2, 'Acknowledged'));
        expect(store.acknowledgeError()).toBeNull();
    });

    it('CMD-3: a hanging recovery read releases busy but blocks commands on stale data', async () => {
        const { store, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.complete();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(store.alarms().state).toBe('stale');
        store.acknowledge(ALARM);
        expect(acknowledged).toHaveLength(1);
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

    it('resolves uncertainty per occurrence and keeps another alarm refusal until its own retry', () => {
        const { store, acknowledged, send } = setUp();
        const other = { ...ALARM, id: 'WTG06.OverPower', subject: 'WTG06' };
        send({ sequence: 1, alarms: [ALARM, other] });
        store.acknowledge(ALARM);
        store.acknowledge(other);
        acknowledged[1]?.error(new HttpErrorResponse({ status: 409 }));
        acknowledged[0]?.error(new HttpErrorResponse({ status: 0 }));
        expect(store.acknowledgeError()).toContain('WTG05: acknowledgement outcome unknown');
        expect(store.acknowledgeError()).toContain('WTG06: the alarm has changed');

        send({ sequence: 2, alarms: [other] });
        expect(store.acknowledgeError()).toBe('WTG06: the alarm has changed since. Look at it again.');
        send({ sequence: 3, alarms: [{ ...ALARM, number: 2 }, other] });
        store.acknowledge({ ...ALARM, number: 2 });
        expect(store.acknowledgeError()).toContain('WTG06');
        store.acknowledge(other);
        expect(store.acknowledgeError()).toBeNull();
    });

    it('CMD-2: a late refusal after reconnect cannot release a newer attempt on the same occurrence', () => {
        const { store, connected, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        connected.next();
        send(list(1));
        store.acknowledge(ALARM);
        expect(acknowledged).toHaveLength(2);
        acknowledged[0]?.error(new HttpErrorResponse({ status: 409 }));
        expect(store.isBeingAcknowledged(ALARM)).toBe(true);
        expect(store.acknowledgeError()).toBeNull();
        acknowledged[1]?.error(new HttpErrorResponse({ status: 409 }));
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(store.acknowledgeError()).toContain('WTG05');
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

    it('a refusal goes when its alarm no longer waits: nobody could clear it by another attempt', () => {
        const { store, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.error(new HttpErrorResponse({ status: 409 }));
        send(list(2, 'Unacknowledged', 2));
        expect(store.acknowledgeError()).toContain('the alarm has changed');

        send(list(3, null));
        send(list(4, 'Unacknowledged', 3));

        expect(store.acknowledgeError()).toBeNull();
    });

    it('says nothing about a refusal that comes after the alarm has gone', () => {
        const { store, acknowledged, send } = setUp();
        send(list(1));
        store.acknowledge(ALARM);
        send(list(2, null));

        acknowledged[0]?.error(new HttpErrorResponse({ status: 404 }));

        expect(store.acknowledgeError()).toBeNull();
    });

    it.each(['before', 'after'])(
        'CMD-1: says that the answer was lost also %s a reconnect brings its list',
        (order) => {
            const { store, connected, lists, acknowledged, send } = setUp();
            send(list(1));
            store.acknowledge(ALARM);
            connected.next();
            const lose = () => {
                acknowledged[0]?.error(new HttpErrorResponse({ status: 0 }));
            };

            if (order === 'before') lose();
            lists[0]?.next(list(1));
            if (order === 'after') lose();

            expect(store.canAcknowledge(ALARM)).toBe(true);
            expect(store.acknowledgeError()).toContain('acknowledgement outcome unknown');
            send(list(2, 'Acknowledged'));
            expect(store.acknowledgeError()).toBeNull();
        },
    );

    it('CMD-1: a late HTTP timeout cannot contradict an already confirmed occurrence', async () => {
        const { store, connected, lists, acknowledged, send } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        store.acknowledge(ALARM);
        send(list(2, 'Acknowledged'));

        await vi.advanceTimersByTimeAsync(6_000);

        expect(store.acknowledgeError()).toBeNull();
        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(acknowledged).toHaveLength(1);
    });

    it('keeps an uncertain result until the list resolves that occurrence', () => {
        const { store, connected, lists, acknowledged, send } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        store.acknowledge(ALARM);
        acknowledged[0]?.error(new HttpErrorResponse({ status: 0 }));

        send(list(2));
        expect(store.acknowledgeError()).toContain('acknowledgement outcome unknown');

        send(list(3, 'Acknowledged'));
        expect(store.acknowledgeError()).toBeNull();
        expect(acknowledged).toHaveLength(1);
    });

    it('lets the operator try again when the server does not answer', async () => {
        const { store, connected, lists } = setUp();
        connected.next();
        lists[0]?.next(list(1));
        store.acknowledge(ALARM);

        await vi.advanceTimersByTimeAsync(6_000);

        expect(store.isBeingAcknowledged(ALARM)).toBe(false);
        expect(store.acknowledgeError()).toBe(
            'WTG05: acknowledgement outcome unknown. The SCADA server does not answer.',
        );
    });
});
