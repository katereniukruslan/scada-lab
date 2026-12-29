import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NEVER, of, Subject, throwError, type Observable } from 'rxjs';

import { ConnectionStore, type ChannelState } from '../../../core/channels';
import { result } from '../../../core/loadable';
import { AccessApi } from '../api/access.api';
import type { Session } from '../model/session';
import { SessionStore } from './session.store';

const ANNA: Session = { name: 'Anna Nowak', permissions: ['alarms.acknowledge', 'plant.read'] };
const PIOTR: Session = { name: 'Piotr Lis', permissions: ['plant.read'] };
const CREDENTIALS = { login: 'piotr', password: 'correct horse battery' };

const refusal = (status: number) => throwError(() => new HttpErrorResponse({ status }));

function setUp(first: Observable<Session | null>) {
    const state = signal<ChannelState | null>(null);
    const api = {
        getSession: vi.fn(() => first),
        logIn: vi.fn((): Observable<Session> => of(PIOTR)),
        logOut: vi.fn((): Observable<unknown> => of(null)),
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: AccessApi, useValue: api },
            { provide: ConnectionStore, useValue: { state } },
        ],
    });

    return { store: TestBed.inject(SessionStore), api, state };
}

describe('SessionStore', () => {
    it('asks the server who is logged in: the browser stores nothing', () => {
        expect(setUp(of(ANNA)).store.session()).toEqual(result(ANNA));
    });

    it('shows the next operator after a login over the present one', async () => {
        const { store, api } = setUp(of(ANNA));
        api.getSession.mockReturnValue(of(PIOTR));

        expect(await store.logIn(CREDENTIALS)).toBe(true);
        expect(store.session()).toEqual(result(PIOTR));
    });

    it('keeps the present operator when the login is refused, and says why until the next attempt', async () => {
        const { store, api } = setUp(of(ANNA));
        api.logIn.mockReturnValueOnce(refusal(401));

        expect(await store.logIn(CREDENTIALS)).toBe(false);
        expect(store.session()).toEqual(result(ANNA));
        expect(store.changeError()).toBe('The login or the password is wrong.');

        api.logIn.mockReturnValueOnce(NEVER);
        void store.logIn(CREDENTIALS);
        expect(store.changeError()).toBeNull();
        expect(store.isChanging()).toBe(true);
    });

    it('tells an unreadable file of users from a wrong password', async () => {
        const { store, api } = setUp(of(null));
        api.logIn.mockReturnValueOnce(refusal(503));

        await store.logIn(CREDENTIALS);

        expect(store.changeError()).toBe('The SCADA server cannot read its users now.');
    });

    it('shows nobody after a logout, and still the user when the logout failed', async () => {
        const { store, api } = setUp(of(ANNA));
        api.logOut.mockReturnValueOnce(refusal(503));

        expect(await store.logOut()).toBe(false);
        expect(store.session()).toEqual(result(ANNA));

        api.getSession.mockReturnValue(of(null));
        expect(await store.logOut()).toBe(true);
        expect(store.session()).toEqual(result(null));
    });

    it('allows what the server listed, and nothing before it answered', () => {
        const { store } = setUp(of(PIOTR));
        expect(store.may('plant.read')).toBe(true);
        expect(store.may('alarms.acknowledge')).toBe(false);

        TestBed.resetTestingModule();
        expect(setUp(NEVER).store.may('plant.read')).toBe(false);
    });

    it('takes a user inside who may see the plant, not everybody who is logged in', () => {
        const inside = (first: Observable<Session | null>) => {
            TestBed.resetTestingModule();
            const { store } = setUp(first);

            return { isSettled: store.isSettled(), hasAccess: store.hasAccess() };
        };

        expect(inside(NEVER)).toEqual({ isSettled: false, hasAccess: false });
        expect(inside(of(null))).toEqual({ isSettled: true, hasAccess: false });
        expect(inside(of({ name: 'Piotr Lis', permissions: [] }))).toEqual({ isSettled: true, hasAccess: false });
        expect(inside(of(PIOTR))).toEqual({ isSettled: true, hasAccess: true });
    });

    it('says what to do when there are no users yet', async () => {
        const { store, api } = setUp(of(null));
        api.logIn.mockReturnValueOnce(refusal(409));

        await store.logIn(CREDENTIALS);

        expect(store.changeError()).toBe('There are no users yet. Add one on the server: scripts/users.sh');
    });

    it('ignores an answer from before the login that comes after it', async () => {
        const late = new Subject<Session | null>();
        const { store, api } = setUp(late);
        api.getSession.mockReturnValue(of(PIOTR));

        await store.logIn(CREDENTIALS);
        late.next(null);

        expect(store.session()).toEqual(result(PIOTR));
    });

    it.each(['connected', 'disconnected'] as const)(
        'asks again when the link is %s: the user may be disabled',
        (link) => {
            const { store, api, state } = setUp(of(ANNA));
            api.getSession.mockReturnValue(of(null));

            state.set(link);
            TestBed.tick();

            expect(store.session()).toEqual(result(null));
        },
    );

    it('asks again also after a bug of the server: the login page has no link that would come back', () => {
        vi.useFakeTimers();
        onTestFinished(() => {
            vi.useRealTimers();
        });
        const { store, api } = setUp(refusal(500));
        expect(store.session().state).toBe('error');
        api.getSession.mockReturnValue(of(ANNA));

        vi.advanceTimersByTime(1_000);

        expect(store.session()).toEqual(result(ANNA));
    });
});
