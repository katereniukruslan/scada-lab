import { TestBed } from '@angular/core/testing';

import { Subject, throwError, type Observable } from 'rxjs';

import { provideFake } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import { LabApi } from '../api/lab.api';
import type { LabTurbine } from '../model/lab-turbine';
import { LabStore } from './lab.store';

const WTG01: LabTurbine = {
    id: 'WTG01',
    reachable: true,
    offline: false,
    windSpeedMs: 9,
    windHeldMs: null,
    powerPercent: null,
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

            return answer;
        },
        setOffline: (id: string, offline: boolean) => command(`${id} offline ${String(offline)}`),
        setWind: (id: string, speedMs: number | null) => command(`${id} wind ${String(speedMs)}`),
    };
    TestBed.configureTestingModule({ providers: [LabStore, provideFake(LabApi, api)] });
    const store = TestBed.inject(LabStore);
    vi.advanceTimersByTime(0);

    return { store, api, lists, commands, calls };
}

describe('LabStore', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('CMD-2: a turbine is busy until the list asked for after the command, not the one asked for before', () => {
        const { store, lists, commands, calls } = setUp();

        store.setOffline('WTG01', true);
        expect(calls).toEqual(['WTG01 offline true']);
        expect(store.isBusy('WTG01')).toBe(true);

        commands[0]?.next();
        commands[0]?.complete();
        lists[0]?.next([WTG01]);
        expect(store.isBusy('WTG01')).toBe(true);

        lists[1]?.next([{ ...WTG01, offline: true }]);

        expect(store.isBusy('WTG01')).toBe(false);
        expect(store.turbines()).toEqual(Loadable.result([{ ...WTG01, offline: true }]));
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

    it('asks for the list once, not on a timer', () => {
        const { lists } = setUp();
        lists[0]?.next([WTG01]);

        vi.advanceTimersByTime(60_000);

        expect(lists).toHaveLength(1);
    });

    it('does not wait forever for a Lab service that hangs', () => {
        const { store, commands } = setUp();
        vi.advanceTimersByTime(5_000);
        expect(store.turbines().state).toBe('error');

        store.setOffline('WTG01', true);
        vi.advanceTimersByTime(5_000);

        expect(commands).toHaveLength(1);
        expect(store.failed()).toBe('WTG01');
        vi.advanceTimersByTime(5_000); // the list does not come either
        expect(store.isBusy('WTG01')).toBe(false);
    });

    it('a failed command names its turbine and frees the button', () => {
        const { store, api, lists } = setUp();
        api.setWind = () => throwError(() => new Error('502'));

        store.setWind('WTG01', 26);
        lists[1]?.next([WTG01]);

        expect(store.failed()).toBe('WTG01');
        expect(store.isBusy('WTG01')).toBe(false);
    });
});
