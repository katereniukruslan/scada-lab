import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOADING, result, type Loadable } from '../../../core/loadable';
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
    TestBed.configureTestingModule({ providers: [{ provide: SessionStore, useValue: store }] });
    const fixture = TestBed.createComponent(LoginStatus);
    await fixture.whenStable();

    return { store, user: new LoginStatusHarness(fixture) };
}

describe('LoginStatus', () => {
    // jsdom has the element without its methods. Escape, focus and the top layer are the browser's own.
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
        ['…', LOADING],
        ['–', { state: 'error', error: 'why' }],
        ['Not logged in', result(null)],
        ['Anna Nowak', result(ANNA)],
        ['Anna Nowak', { state: 'stale', value: ANNA, error: null }],
    ] as const)('shows %s in the header', async (text, session) => {
        expect((await render(session)).user.header()).toBe(text);
    });

    it('closes after a login and keeps no password', async () => {
        const { user, store } = await render(result(null));
        await user.open();
        expect(user.isOpen()).toBe(true);

        await user.logIn('anna', 'correct horse battery');

        expect(store.logIn).toHaveBeenCalledWith({ login: 'anna', password: 'correct horse battery' });
        expect(user.isOpen()).toBe(false);
        expect(user.password()).toBe('');
    });

    it('stays open after a refusal, with the reason and an empty password', async () => {
        const { user, store } = await render(result(ANNA));
        store.logIn.mockImplementation(() => {
            store.changeError.set('The login or the password is wrong.');

            return Promise.resolve(false);
        });
        await user.open();

        await user.logIn('piotr', 'wrong');

        expect(user.isOpen()).toBe(true);
        expect(user.error()).toBe('The login or the password is wrong.');
        expect(user.password()).toBe('');
        expect(user.header()).toBe('Anna Nowak');
    });

    it('asks the server nothing while a field is empty, and says so', async () => {
        const { user, store } = await render(result(null));
        await user.open();

        await user.logIn('anna', '');
        expect(user.error()).toBe('Enter the password.');

        await user.logIn('  ', '');
        expect(user.error()).toBe('Enter the login.');

        expect(store.logIn).not.toHaveBeenCalled();
        expect(user.isOpen()).toBe(true);
    });

    it('offers a logout only to somebody who is logged in', async () => {
        const { user, store } = await render(result(ANNA));
        await user.open();
        expect(user.isOpen()).toBe(true);

        await user.click('Log out');
        expect(user.isOpen()).toBe(false);

        store.session.set(result(null));
        await user.open();
        expect(user.button('Log out')).toBeNull();
    });
});
