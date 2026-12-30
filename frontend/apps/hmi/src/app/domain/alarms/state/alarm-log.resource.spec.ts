import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, Subject, type Observable } from 'rxjs';

import { ConnectionStore, type ChannelState } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { ALARMS_STREAM } from '../api/alarms-stream';
import { AlarmsApi } from '../api/alarms.api';
import type { AlarmLogLine } from '../model/alarm';
import { alarmLogResource } from './alarm-log.resource';

function lines(newest: number): readonly AlarmLogLine[] {
    return Array.from({ length: newest }, (_, index) => ({
        id: newest - index,
        at: new Date(0),
        subject: 'WTG05',
        condition: 'NoData',
        priority: 'Medium',
        transition: 'Raised',
        user: null,
    }));
}

function setUp(stored: number) {
    const getLog = vi.fn((before: number | null, limit: number): Observable<readonly AlarmLogLine[]> =>
        of(
            lines(stored)
                .filter(({ id }) => before === null || id < before)
                .slice(0, limit),
        ),
    );
    const [connected, logWritten] = [new Subject<void>(), new Subject<void>()];
    const connection = signal<ChannelState>('connected');
    TestBed.configureTestingModule({
        providers: [
            { provide: AlarmsApi, useValue: { getLog } },
            { provide: ALARMS_STREAM, useValue: { state: connection, connected, logWritten } },
            { provide: ConnectionStore, useValue: { state: signal('connected') } },
        ],
    });
    const before = signal<number | null>(null);
    const log = TestBed.runInInjectionContext(() => alarmLogResource(before));
    TestBed.tick();

    return {
        getLog,
        before,
        log,
        connected,
        logWritten,
        connection,
        pass: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    };
}

describe('alarmLogResource', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('goes page by page to the end, without a line lost or shown twice', async () => {
        const { before, log, pass } = setUp(50);
        await pass(0);
        const first = Loadable.lastKnownOr(log(), null);
        expect([first?.lines[0]?.id, first?.lines.at(-1)?.id, first?.olderThan]).toEqual([50, 26, 26]);

        before.set(26);
        TestBed.tick();
        await pass(0);

        const last = Loadable.lastKnownOr(log(), null);
        expect([last?.lines[0]?.id, last?.lines.at(-1)?.id, last?.olderThan]).toEqual([25, 1, null]);
    });

    it('reads the newest page again when there are new lines or a new connection, and an older one once', async () => {
        const { getLog, before, connected, logWritten, pass } = setUp(50);
        await pass(600_000);
        expect(getLog).toHaveBeenCalledTimes(1);

        logWritten.next();
        await pass(0);
        expect(getLog).toHaveBeenCalledTimes(2);
        connected.next();
        await pass(0);
        expect(getLog).toHaveBeenCalledTimes(3);

        before.set(26);
        TestBed.tick();
        logWritten.next();
        await pass(60_000);

        expect(getLog).toHaveBeenCalledTimes(4);
    });

    it('reads once more when lines were written during a request: its answer may be without them', async () => {
        const answers: Subject<readonly AlarmLogLine[]>[] = [];
        const { getLog, log, logWritten, pass } = setUp(1);
        await pass(0);
        getLog.mockImplementation(() => {
            const answer = new Subject<readonly AlarmLogLine[]>();
            answers.push(answer);

            return answer;
        });
        const reply = async (index: number, newest: number) => {
            answers[index]?.next(lines(newest));
            answers[index]?.complete();
            await pass(0);
        };

        logWritten.next();
        await pass(0);
        logWritten.next();
        logWritten.next();
        await reply(0, 2);
        expect(answers).toHaveLength(2);
        await reply(1, 4);

        expect(Loadable.lastKnownOr(log(), null)?.lines[0]?.id).toBe(4);
        expect(answers).toHaveLength(2);
    });

    it('does not show the newest page as up to date without a connection, and an older one stays as it is', async () => {
        const { before, log, connection, pass } = setUp(50);
        await pass(0);
        expect(log().state).toBe('result');

        connection.set('disconnected');
        expect(log().state).toBe('stale');

        before.set(26);
        TestBed.tick();
        await pass(0);
        expect(log().state).toBe('result');
    });
});
