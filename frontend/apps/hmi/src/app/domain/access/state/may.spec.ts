import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideFake } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import type { Session } from '../model/session';
import { MAY } from './may';
import { SessionStore } from './session.store';

const PIOTR: Session = { name: 'Piotr Lis', permissions: ['plant.read'] };

describe('MAY', () => {
    it('allows what the server listed, and nothing while nobody is known', () => {
        const session = signal<Loadable<Session | null>>(Loadable.loading);
        TestBed.configureTestingModule({ providers: [provideFake(SessionStore, { session })] });
        const may = TestBed.inject(MAY);
        expect(may('plant.read')).toBe(false);

        session.set(Loadable.result(PIOTR));
        expect(may('plant.read')).toBe(true);
        expect(may('alarms.acknowledge')).toBe(false);

        session.set(Loadable.result(null));
        expect(may('plant.read')).toBe(false);
    });

    it('ACCESS-3: takes nothing away when the sessions cannot be read', () => {
        const session = signal<Loadable<Session | null>>({ state: 'stale', last: PIOTR, error: 'why' });
        TestBed.configureTestingModule({ providers: [provideFake(SessionStore, { session })] });

        expect(TestBed.inject(MAY)('plant.read')).toBe(true);
    });
});
