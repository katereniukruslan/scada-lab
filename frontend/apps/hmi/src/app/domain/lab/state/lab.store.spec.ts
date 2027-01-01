import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { Subject, take, throwError, type Observable } from 'rxjs';

import { provideFake } from '../../../../testing';
import { PageActivity } from '../../../core/browser';
import { Loadable } from '../../../core/loadable';
import { LabApi, type LabTurbine } from '../api/lab.api';
import { LabStore } from './lab.store';

const WTG01: LabTurbine = {
    id: 'WTG01',
    state: 'reachable',
    windSpeedMs: 9,
    overrides: { offline: false, windSpeedMs: null, powerPercent: null },
};

function setUp() {
    vi.useFakeTimers();
    const lists: Subject<readonly LabTurbine[]>[] = [];
    const commands: Subject<void>[] = [];
    const calls: string[] = [];
    const command = (name: string): Observable<void> => {
        calls.push(name);
        const answer = new Subject<void>();
        commands.push(answer);

        return answer;
    };
    const api = {
        list: (): Observable<readonly LabTurbine[]> => {
            const answer = new Subject<readonly LabTurbine[]>();
            lists.push(answer);

            return answer.pipe(take(1));
        },
        setOffline: (id: string, offline: boolean) => command(`${id} offline ${String(offline)}`),
        setPower: (id: string, percent: number | null) => command(`${id} power ${String(percent)}`),
        setWind: (id: string, speedMs: number | null) => command(`${id} wind ${String(speedMs)}`),
    };
    const wakeUps = new Subject<void>();
    const page = { wakeUps, isHidden: vi.fn(() => false) };
    TestBed.configureTestingModule({
        providers: [LabStore, provideFake(LabApi, api), provideFake(PageActivity, page)],
    });
    const store = TestBed.inject(LabStore);
    vi.advanceTimersByTime(0);

    return { store, api, lists, commands, calls, page };
}

describe('LabStore', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('CMD-3: rejects commands without a current reachable Lab turbine and allows recovery', () => {
        const { store, lists, calls } = setUp();
        store.setOffline('WTG01', false);
        lists[0]?.error(new Error('No answer'));
        store.setWind('WTG01', 26);
        store.refresh();
        lists[1]?.next([{ id: 'WTG01', state: 'unreachable' }]);
        store.setPower('WTG01', 50);
        store.setOffline('WTG02', true);
        store.refresh();
        lists[2]?.next([WTG01]);
        store.refresh();
        lists[3]?.error(new Error('No answer'));
        store.setPower('WTG01', null);
        store.setWind('WTG01', null);
        store.setOffline('WTG01', true);
        expect(calls).toEqual([]);
        expect(store.isBusy('WTG01')).toBe(false);

        store.refresh();
        lists[4]?.next([{ ...WTG01, overrides: { ...WTG01.overrides, offline: true } }]);
        store.setOffline('WTG01', false);
        expect(calls).toEqual(['WTG01 offline false']);
    });

    it('CMD-2: blocks competing commands only for the same turbine', () => {
        const { store, lists, calls } = setUp();
        lists[0]?.next([WTG01, { ...WTG01, id: 'WTG02' }]);
        store.setWind('WTG01', 26);
        store.setPower('WTG01', 70);
        store.setPower('WTG02', 70);
        expect(calls).toEqual(['WTG01 wind 26', 'WTG02 power 70']);
    });

    it('CMD-2: a turbine is busy until the list asked for after the command, not the one asked for before', () => {
        const { store, lists, commands, calls } = setUp();

        lists[0]?.next([WTG01]);
        store.refresh();
        store.setOffline('WTG01', true);
        expect(calls).toEqual(['WTG01 offline true']);
        expect(store.isBusy('WTG01')).toBe(true);

        commands[0]?.next();
        commands[0]?.complete();
        lists[1]?.next([WTG01]);
        store.setWind('WTG01', 26);
        expect(calls).toEqual(['WTG01 offline true']);
        expect(store.isBusy('WTG01')).toBe(true);

        lists[2]?.next([{ ...WTG01, overrides: { ...WTG01.overrides, offline: true } }]);

        expect(store.isBusy('WTG01')).toBe(false);
        expect(store.turbines()).toEqual(
            Loadable.result([{ ...WTG01, overrides: { ...WTG01.overrides, offline: true } }]),
        );
    });

    it('keeps the list and says so when the Lab service stops', () => {
        const { store, lists, commands } = setUp();
        expect(store.turbines()).toEqual(Loadable.loading);
        lists[0]?.next([WTG01]);

        store.setOffline('WTG01', true);
        commands[0]?.complete();
        lists[1]?.error(new Error('no answer'));

        expect(store.turbines()).toMatchObject({ state: 'stale', last: [WTG01] });
    });

    it('comes back after a failed request when the person asks for the list again', () => {
        const { store, lists } = setUp();
        lists[0]?.error(new Error('no answer'));
        expect(store.turbines().state).toBe('error');

        store.refresh();
        lists[1]?.next([WTG01]);

        expect(store.turbines()).toEqual(Loadable.result([WTG01]));
    });

    it('observes external wind changes and recovers after a failed poll', () => {
        const { store, lists } = setUp();
        lists[0]?.next([WTG01]);
        vi.advanceTimersByTime(10_000);
        expect(store.turbines()).toEqual(Loadable.result([WTG01]));
        lists[1]?.error(new Error('Unavailable'));
        expect(store.turbines().state).toBe('stale');
        expect(store.canControl('WTG01')).toBe(false);
        vi.advanceTimersByTime(10_000);
        const changed = { ...WTG01, overrides: { ...WTG01.overrides, windSpeedMs: 26 } };
        lists[2]?.next([changed]);
        expect(store.turbines()).toEqual(Loadable.result([changed]));
        expect(store.canControl('WTG01')).toBe(true);
    });

    it('CMD-3: pauses hidden polls and requires a fresh list on return', () => {
        const { store, lists, page, calls } = setUp();
        lists[0]?.next([WTG01]);
        page.isHidden.mockReturnValue(true);
        page.wakeUps.next();
        vi.advanceTimersByTime(60_000);
        expect(lists).toHaveLength(1);
        page.isHidden.mockReturnValue(false);
        page.wakeUps.next();
        expect(store.turbines()).toEqual({ state: 'stale', last: [WTG01], error: null });
        store.setWind('WTG01', 26);
        expect(calls).toEqual([]);
        lists[1]?.next([WTG01]);
        expect(store.canControl('WTG01')).toBe(true);
    });

    it('CMD-2: a command replaces a poll and the next tick leaves its refresh alone', () => {
        const { store, lists, commands } = setUp();
        lists[0]?.next([WTG01]);
        vi.advanceTimersByTime(10_000);
        store.setWind('WTG01', 26);
        commands[0]?.complete();
        expect(lists[1]?.observed).toBe(false);
        lists[2]?.next([WTG01]);
        vi.advanceTimersByTime(9_900);
        store.setWind('WTG01', null);
        commands[1]?.complete();
        vi.advanceTimersByTime(100);
        expect(lists).toHaveLength(4);
        expect(store.isBusy('WTG01')).toBe(true);
        lists[3]?.next([WTG01]);
        expect(store.isBusy('WTG01')).toBe(false);
    });

    it('stops reads, wake-ups and polling with the screen', () => {
        const { lists, page } = setUp();
        TestBed.resetTestingModule();
        expect(lists[0]?.observed).toBe(false);
        page.wakeUps.next();
        vi.advanceTimersByTime(30_000);
        expect(lists).toHaveLength(1);
    });

    it.each([400, 404])('reports a refusal before dispatch for HTTP %i', (status) => {
        const { store, lists, commands } = setUp();
        lists[0]?.next([WTG01]);
        store.setWind('WTG01', 26);
        commands[0]?.error(new HttpErrorResponse({ status }));
        lists[1]?.next([WTG01]);
        expect(store.commandIssues()).toEqual([{ id: 'WTG01', outcome: 'rejected' }]);
    });

    it('an issue goes with its turbine, but not because the list failed', () => {
        const { store, lists, commands } = setUp();
        lists[0]?.next([WTG01]);
        store.setWind('WTG01', 26);
        commands[0]?.error(new HttpErrorResponse({ status: 404 }));
        lists[1]?.error(new Error('No answer'));
        expect(store.commandIssues()).toHaveLength(1);

        store.refresh();
        lists[2]?.next([{ ...WTG01, id: 'WTG02' }]);

        expect(store.commandIssues()).toEqual([]);
    });

    it('CMD-1: reads back applied wind after a lost reply without resending or claiming success', () => {
        const { store, lists, calls } = setUp();
        lists[0]?.next([WTG01]);
        store.setWind('WTG01', 26);
        vi.advanceTimersByTime(5_000);
        expect(store.isBusy('WTG01')).toBe(true);
        const changed = { ...WTG01, overrides: { ...WTG01.overrides, windSpeedMs: 26 } };
        lists[1]?.next([changed]);
        expect(store.turbines()).toEqual(Loadable.result([changed]));
        expect(store.isBusy('WTG01')).toBe(false);
        vi.advanceTimersByTime(5_000);
        lists[2]?.next([changed]);
        expect(store.commandIssues()).toEqual([{ id: 'WTG01', outcome: 'unknown' }]);
        expect(calls).toEqual(['WTG01 wind 26']);
    });

    it('does not wait forever for a Lab service that hangs', () => {
        const { store, commands, lists } = setUp();
        vi.advanceTimersByTime(5_000);
        expect(store.turbines().state).toBe('error');

        store.refresh();
        lists[1]?.next([WTG01]);
        store.setOffline('WTG01', true);
        vi.advanceTimersByTime(5_000);

        expect(commands).toHaveLength(1);
        expect(store.commandIssues()).toEqual([{ id: 'WTG01', outcome: 'unknown' }]);
        vi.advanceTimersByTime(5_000); // the list does not come either
        expect(store.isBusy('WTG01')).toBe(false);
    });

    it('keeps failures independent when commands finish out of order and one turbine retries', () => {
        const { store, lists, commands } = setUp();
        const turbines = [WTG01, { ...WTG01, id: 'WTG02' }];
        lists[0]?.next(turbines);
        store.setOffline('WTG01', true);
        store.setWind('WTG02', 26);
        commands[1]?.error(new HttpErrorResponse({ status: 502 }));
        commands[0]?.error(new HttpErrorResponse({ status: 502 }));
        lists[2]?.next(turbines);

        expect(store.commandIssues()).toEqual([
            { id: 'WTG02', outcome: 'unknown' },
            { id: 'WTG01', outcome: 'unknown' },
        ]);
        store.setPower('WTG01', 70);
        expect(store.commandIssues()).toEqual([{ id: 'WTG02', outcome: 'unknown' }]);
        commands[2]?.complete();
        lists[3]?.next(turbines);
        expect(store.commandIssues()).toEqual([{ id: 'WTG02', outcome: 'unknown' }]);
    });

    it('a 502 leaves the outcome unknown and frees the button after readback', () => {
        const { store, api, lists } = setUp();
        lists[0]?.next([WTG01]);
        api.setWind = () => throwError(() => new HttpErrorResponse({ status: 502 }));

        store.setWind('WTG01', 26);
        lists[1]?.next([WTG01]);

        expect(store.commandIssues()).toEqual([{ id: 'WTG01', outcome: 'unknown' }]);
        expect(store.isBusy('WTG01')).toBe(false);
    });
});
