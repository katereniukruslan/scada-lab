import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Loadable } from '../../../core/loadable';
import { SessionStore, type Session } from '../../../domain/access';
import { LoginPage } from './login-page.component';

async function render(first: Loadable<Session | null>) {
    const store = {
        session: signal(first),
        isChanging: signal(false),
        changeError: signal<string | null>(null),
    };
    TestBed.configureTestingModule({
        providers: [{ provide: SessionStore, useValue: store }],
    });
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const page: unknown = fixture.nativeElement;

    if (!(page instanceof HTMLElement)) throw new Error('LoginPage did not render an element.');

    return { page };
}

describe('LoginPage', () => {
    it('says why there is no login while the server does not answer', async () => {
        const { page } = await render({ state: 'error', error: 'No answer.' });

        expect(page.querySelector('form')).toBeNull();
        expect(page.textContent).toContain('No answer.');
        expect(page.textContent).toContain('Trying again automatically.');
    });

    it('tells a user without a role why they see no plant', async () => {
        const { page } = await render(Loadable.result({ name: 'Piotr Lis', permissions: [] }));

        expect(page.textContent).toContain('Piotr Lis is logged in but has no permission to see the plant.');
        expect(page.querySelector('form')).not.toBeNull();
    });

    it('asks who it is when nobody is logged in', async () => {
        const { page } = await render(Loadable.result(null));

        expect(page.querySelector('form')).not.toBeNull();
    });
});
