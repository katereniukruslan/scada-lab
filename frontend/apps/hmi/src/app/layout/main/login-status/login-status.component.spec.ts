import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideFake } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import { SessionStore, type Credentials, type Session } from '../../../domain/access';
import { LoginStatus } from './login-status.component';
import { LoginStatusHarness } from './login-status.component.harness';

const ANNA: Session = { name: 'Anna Nowak', permissions: [] };

async function render(session: Loadable<Session | null>) {
    const store = {
        session: signal(session),
        isChanging: signal(false),
        changeError: signal<string | null>(null),
        logIn: vi.fn<(credentials: Credentials) => Promise<boolean>>(() => Promise.resolve(true)),
        logOut: vi.fn(() => Promise.resolve(true)),
        forgetError: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [provideFake(SessionStore, store)] });
    const fixture = TestBed.createComponent(LoginStatus);
    await fixture.whenStable();

    return { fixture, store, user: new LoginStatusHarness(fixture) };
}

describe('LoginStatus', () => {
    beforeAll(() => {
        Object.assign(HTMLDialogElement.prototype, {
            showModal(this: HTMLDialogElement) {
                this.setAttribute('open', '');
            },
            close(this: HTMLDialogElement) {
                this.removeAttribute('open');
                this.dispatchEvent(new Event('close'));
            },
        });
    });

    afterAll(() => {
        Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
        Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
    });

    it.each([
        ['Checking session…', Loadable.loading],
        ['Session unavailable', { state: 'error', error: 'why' }],
        ['Not logged in', Loadable.result(null)],
        ['Anna Nowak', Loadable.result(ANNA)],
        ['Session unavailable', { state: 'stale', last: null, error: 'Offline' }],
        ['Last known user: Anna Nowak', { state: 'stale', last: ANNA, error: null }],
    ] as const)('shows %s in the header', async (text, session) => {
        expect((await render(session)).user.header()).toBe(text);
    });

    it('LIVE-2: reports a failed refresh in the open dialog and header until the session recovers', async () => {
        const { fixture, store, user } = await render(Loadable.result(ANNA));
        await user.open();
        expect(user.status()).toContain('Anna Nowak is logged in');
        store.session.update((session) => Loadable.afterFailure(session, 'Offline'));
        await fixture.whenStable();
        expect(user.status()).toBe('Last known user: Anna Nowak');
        expect(user.header()).toBe(user.status());
        expect(user.label()).toContain(user.status());
        expect(user.offersLogout()).toBe(true);

        store.session.set(Loadable.result(null));
        await fixture.whenStable();
        expect(user.status()).toBe('Not logged in');
        expect(user.header()).toBe(user.status());
        expect(user.offersLogout()).toBe(false);
        await user.cancel();
        expect(user.isOpen()).toBe(false);
        expect(store.logOut).not.toHaveBeenCalled();
    });

    it('LIVE-2: an unconfirmed anonymous session cannot establish logout', async () => {
        const { user } = await render(Loadable.toStale(Loadable.result(null)));
        await user.open();
        expect(user.status()).toBe('Session unavailable');
        expect(user.offersLogout()).toBe(false);
    });

    it('closes after a login and keeps no password', async () => {
        const { user, store } = await render(Loadable.result(null));
        await user.open();
        expect(user.isOpen()).toBe(true);

        await user.logIn('anna', 'correct horse battery');

        expect(store.logIn).toHaveBeenCalledWith({ login: 'anna', password: 'correct horse battery' });
        expect(user.isOpen()).toBe(false);
        expect(user.password()).toBe('');
    });

    it('stays open after a refusal, with the reason and an empty password', async () => {
        const { user, store } = await render(Loadable.result(ANNA));
        store.logIn.mockImplementation(() => {
            store.changeError.set('The login or the password is wrong.');

            return Promise.resolve(false);
        });
        await user.open();

        await user.logIn('piotr', 'wrong');

        expect(user.isOpen()).toBe(true);
        expect(user.error()).toBe('The login or the password is wrong.');
        expect(user.errorRole()).toBe('alert');
        expect(user.password()).toBe('');
        expect(user.header()).toBe('Anna Nowak');
    });

    it('asks the server nothing while a field is empty, and says so', async () => {
        const { user, store } = await render(Loadable.result(null));
        await user.open();

        await user.logIn('anna', '');
        expect(user.error()).toBe('Enter the password.');

        await user.logIn('  ', '');
        expect(user.error()).toBe('Enter the login.');

        expect(store.logIn).not.toHaveBeenCalled();
        expect(user.isOpen()).toBe(true);
    });

    it('offers a logout only to somebody who is logged in', async () => {
        const { user, store } = await render(Loadable.result(ANNA));
        await user.open();
        expect(user.isOpen()).toBe(true);

        await user.logOut();
        expect(user.isOpen()).toBe(false);

        store.session.set(Loadable.result(null));
        await user.open();
        expect(user.offersLogout()).toBe(false);
    });
});
