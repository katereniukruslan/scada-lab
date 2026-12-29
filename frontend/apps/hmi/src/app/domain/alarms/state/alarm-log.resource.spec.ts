import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, type Observable } from 'rxjs';

import { ConnectionStore } from '../../../core/channels';
import { valueOr } from '../../../core/loadable';
import { AlarmsApi } from '../api/alarms.api';
import type { AlarmLogLine } from '../model/alarm';
import { alarmLogResource } from './alarm-log.resource';

/** Lines from `newest` down to 1. */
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
    TestBed.configureTestingModule({
        providers: [
            { provide: AlarmsApi, useValue: { getLog } },
            { provide: ConnectionStore, useValue: { state: signal('connected') } },
        ],
    });
    const before = signal<number | null>(null);
    const log = TestBed.runInInjectionContext(() => alarmLogResource(before));
    TestBed.tick();

    return { getLog, before, log, pass: (ms: number) => vi.advanceTimersByTimeAsync(ms) };
}

describe('alarmLogResource', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('goes page by page to the end, without a line lost or shown twice', async () => {
        const { before, log, pass } = setUp(50);
        await pass(0);
        const first = valueOr(log(), null);
        expect([first?.lines[0]?.id, first?.lines.at(-1)?.id, first?.olderThan]).toEqual([50, 26, 26]);

        before.set(26);
        TestBed.tick();
        await pass(0);

        const last = valueOr(log(), null);
        expect([last?.lines[0]?.id, last?.lines.at(-1)?.id, last?.olderThan]).toEqual([25, 1, null]);
    });

    it('keeps the newest page up to date and reads an older one once', async () => {
        const { getLog, before, pass } = setUp(50);
        await pass(5_100);
        expect(getLog).toHaveBeenCalledTimes(2);

        before.set(26);
        TestBed.tick();
        await pass(60_000);

        expect(getLog).toHaveBeenCalledTimes(3);
    });
});
