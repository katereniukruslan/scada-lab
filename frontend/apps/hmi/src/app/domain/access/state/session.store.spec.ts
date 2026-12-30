import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { filter, NEVER, of, Subject, throwError, type Observable } from 'rxjs';

import { PageActivity } from '../../../core/browser';
import { Loadable } from '../../../core/loadable';
import { AccessApi } from '../api/access.api';
import { SESSION_BROADCAST, type SessionMessage } from '../api/session-broadcast';
import { UNAUTHORIZED_REQUESTS } from '../api/unauthorized';
import type { Session } from '../model/session';
import { SessionStore } from './session.store';

const ANNA: Session = { name: 'Anna Nowak', permissions: ['alarms.acknowledge', 'plant.read'] };
const PIOTR: Session = { name: 'Piotr Lis', permissions: ['plant.read'] };
const CREDENTIALS = { login: 'piotr', password: 'correct horse battery' };

const refusal = (status: number) => throwError(() => new HttpErrorResponse({ status }));

function setUp(first: Observable<Session | null>) {
    const [wakeUps, messages, send] = [new Subject<void>(), new Subject<SessionMessage>(), vi.fn()];
    let isHidden = false;
    const api = {
        getSession: vi.fn(() => first),
        logIn: vi.fn((): Observable<Session> => of(PIOTR)),
        logOut: vi.fn((): Observable<unknown> => of(null)),
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: AccessApi, useValue: api },
            { provide: PageActivity, useValue: { wakeUps, isHidden: () => isHidden } },
            {
                provide: SESSION_BROADCAST,
                useValue: {
                    received: (message: SessionMessage) => messages.pipe(filter((sent) => sent === message)),
                    send,
                },
            },
        ],
    });

    return { store: TestBed.inject(SessionStore), api, wakeUps, messages, send, hide: () => (isHidden = true) };
}

describe('SessionStore', () => {
    it('asks the server who is logged in: the browser stores nothing', () => {
        expect(setUp(of(ANNA)).store.session()).toEqual(Loadable.result(ANNA));
    });

    it('shows the next operator after a login over the present one', async () => {
        const { store, api } = setUp(of(ANNA));
        api.getSession.mockReturnValue(of(PIOTR));

        expect(await store.logIn(CREDENTIALS)).toBe(true);
        expect(store.session()).toEqual(Loadable.result(PIOTR));
    });

    it('keeps the present operator when the login is refused, and says why until the next attempt', async () => {
        const { store, api } = setUp(of(ANNA));
        api.logIn.mockReturnValueOnce(refusal(401));

        expect(await store.logIn(CREDENTIALS)).toBe(false);
        expect(store.session()).toEqual(Loadable.result(ANNA));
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
        expect(store.session()).toEqual(Loadable.result(ANNA));

        api.getSession.mockReturnValue(of(null));
        expect(await store.logOut()).toBe(true);
        expect(store.session()).toEqual(Loadable.result(null));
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

        expect(store.session()).toEqual(Loadable.result(PIOTR));
    });

    describe('while the page is open', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it('notices within 30 s that the user was disabled', () => {
            const { store, api } = setUp(of(ANNA));
            api.getSession.mockReturnValue(of(null));

            vi.advanceTimersByTime(29_000);
            expect(store.session()).toEqual(Loadable.result(ANNA));

            vi.advanceTimersByTime(1_000);
            expect(store.session()).toEqual(Loadable.result(null));
        });

        it('ACCESS-3: keeps the operator inside when the sessions cannot be read', () => {
            const { store, api } = setUp(of(ANNA));
            api.getSession.mockReturnValue(refusal(503));

            vi.advanceTimersByTime(30_000);

            expect(store.session().state).toBe('stale');
            expect(store.hasAccess()).toBe(true);
        });

        it('asks for nothing while the page is hidden, and at once when it is shown again', () => {
            const { api, hide, wakeUps } = setUp(of(ANNA));
            hide();
            vi.advanceTimersByTime(600_000);
            expect(api.getSession).toHaveBeenCalledTimes(1);

            wakeUps.next();

            expect(api.getSession).toHaveBeenCalledTimes(2);
        });

        it('does not ask during a login: the old session has ended, the new one is not here yet', () => {
            const { store, api, wakeUps } = setUp(of(ANNA));
            api.logIn.mockReturnValueOnce(NEVER);
            void store.logIn(CREDENTIALS);

            vi.advanceTimersByTime(4_000);
            expect(store.isChanging()).toBe(true);
            wakeUps.next();

            expect(api.getSession).toHaveBeenCalledTimes(1);
        });
    });

    it.each<SessionMessage>(['login', 'logout'])('asks at once after a %s in another page', (message) => {
        const { store, api, messages } = setUp(of(ANNA));
        api.getSession.mockReturnValue(of(null));

        messages.next(message);

        expect(store.session()).toEqual(Loadable.result(null));
    });

    it('asks at once when any request was refused, and believes only the answer', () => {
        const { store, api } = setUp(of(ANNA));

        TestBed.inject(UNAUTHORIZED_REQUESTS).next();
        expect(api.getSession).toHaveBeenCalledTimes(2);
        expect(store.session()).toEqual(Loadable.result(ANNA));

        api.getSession.mockReturnValue(of(null));
        TestBed.inject(UNAUTHORIZED_REQUESTS).next();
        expect(store.session()).toEqual(Loadable.result(null));
    });

    it('announces every login, here or in another page: the old session ended with its connections', async () => {
        const { store, api, messages } = setUp(of(ANNA));
        let logins = 0;
        store.loggedIn.subscribe(() => logins++);

        api.logIn.mockReturnValueOnce(refusal(401));
        await store.logIn(CREDENTIALS);
        await store.logOut();
        messages.next('logout');
        expect(logins).toBe(0);

        await store.logIn(CREDENTIALS);
        expect(logins).toBe(1);
        messages.next('login');
        expect(logins).toBe(2);
    });

    it('tells the other pages about a login and a logout, not about a refusal', async () => {
        const { store, api, send } = setUp(of(null));
        api.logIn.mockReturnValueOnce(refusal(401));
        await store.logIn(CREDENTIALS);
        expect(send).not.toHaveBeenCalled();

        await store.logIn(CREDENTIALS);
        await store.logOut();

        expect(send.mock.calls).toEqual([['login'], ['logout']]);
    });

    it('asks again soon also after a bug of the server: without a session there is no screen', () => {
        vi.useFakeTimers();
        onTestFinished(() => {
            vi.useRealTimers();
        });
        const { store, api } = setUp(refusal(500));
        expect(store.session().state).toBe('error');
        api.getSession.mockReturnValue(of(ANNA));

        vi.advanceTimersByTime(1_000);

        expect(store.session()).toEqual(Loadable.result(ANNA));
    });
});
