import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { elements, hostElement, provideFake } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import { SessionStore, type Session } from '../../../domain/access';
import { LoginPage } from './login-page.component';

const ELEMENTS = { form: 'login-form' } as const;

async function render(first: Loadable<Session | null>) {
    const store = {
        session: signal(first),
        isChanging: signal(false),
        changeError: signal<string | null>(null),
    };
    TestBed.configureTestingModule({
        providers: [provideFake(SessionStore, store)],
    });
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const element = hostElement(fixture);

    return { fixture, store, element, page: elements(element) };
}

describe('LoginPage', () => {
    it('says why there is no login while the server does not answer', async () => {
        const { element, page } = await render({ state: 'error', error: 'No answer.' });

        expect(page.has(ELEMENTS.form)).toBe(false);
        expect(element.textContent).toContain('No answer.');
        expect(element.textContent).toContain('Trying again automatically.');
    });

    it('LIVE-2: avoids claiming a cached user is logged in or lacks permission', async () => {
        const { element, page } = await render(Loadable.toStale(Loadable.result({ name: 'Anna', permissions: [] })));
        expect(element.textContent).toContain('The current session could not be verified.');
        expect(element.textContent).not.toContain('is logged in');
        expect(page.has(ELEMENTS.form)).toBe(true);
    });

    it('keeps the login form mounted during a failed refresh and recovery', async () => {
        const { fixture, store, page } = await render(Loadable.result(null));
        const form = page.get(ELEMENTS.form);
        store.session.update((session) => Loadable.afterFailure(session, 'Offline'));
        await fixture.whenStable();
        expect(page.get(ELEMENTS.form)).toBe(form);
        store.session.set(Loadable.result(null));
        await fixture.whenStable();
        expect(page.get(ELEMENTS.form)).toBe(form);
    });

    it('tells a user without a role why they see no plant', async () => {
        const { element, page } = await render(Loadable.result({ name: 'Piotr Lis', permissions: [] }));

        expect(element.textContent).toContain('Piotr Lis is logged in but has no permission to see the plant.');
        expect(page.has(ELEMENTS.form)).toBe(true);
    });

    it('asks who it is when nobody is logged in', async () => {
        const { page } = await render(Loadable.result(null));

        expect(page.has(ELEMENTS.form)).toBe(true);
    });
});
