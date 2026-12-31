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

    return { element, page: elements(element) };
}

describe('LoginPage', () => {
    it('says why there is no login while the server does not answer', async () => {
        const { element, page } = await render({ state: 'error', error: 'No answer.' });

        expect(page.has(ELEMENTS.form)).toBe(false);
        expect(element.textContent).toContain('No answer.');
        expect(element.textContent).toContain('Trying again automatically.');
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
