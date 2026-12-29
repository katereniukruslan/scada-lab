import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { App } from './app.component';
import { loginGuard, plantGuard, provideSessionWatcher } from './app.session';
import { PageLoad } from './core/browser';
import { ConnectionStore } from './core/channels';
import { LOADING, result, type Loadable } from './core/loadable';
import { SessionStore, type Session } from './domain/access';

@Component({ selector: 'hmi-plant', template: 'the plant', changeDetection: ChangeDetectionStrategy.OnPush })
class Plant {}

@Component({ selector: 'hmi-login', template: 'the login', changeDetection: ChangeDetectionStrategy.OnPush })
class Login {}

const ANNA = result<Session | null>({ name: 'Anna Nowak', permissions: ['plant.read'] });

function open(url: string, first: Loadable<Session | null>) {
    const session = signal(first);
    const replace = vi.fn();
    const isSettled = computed(() => session().state !== 'loading');
    const hasAccess = computed(() => {
        const data = session();

        return (data.state === 'result' || data.state === 'stale') && data.value !== null;
    });
    TestBed.configureTestingModule({
        providers: [
            provideRouter([
                { path: 'login', canActivate: [loginGuard], component: Login },
                { path: '', canActivate: [plantGuard], children: [{ path: '**', component: Plant }] },
            ]),
            { provide: SessionStore, useValue: { isSettled, hasAccess } },
            { provide: ConnectionStore, useValue: { state: signal(null) } },
            provideSessionWatcher(),
            { provide: PageLoad, useValue: { replace } },
        ],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const navigation = router.navigateByUrl(url);
    const settle = async () => {
        await navigation;
        await fixture.whenStable();
    };
    const element: unknown = fixture.nativeElement;
    const text = () => (element instanceof HTMLElement ? element.textContent.trim() : '');

    return { fixture, session, replace, router, settle, text };
}

describe('App', () => {
    it('shows nothing until the server has answered, then the screen of the address', async () => {
        const { session, router, settle, text } = open('/trends?tag=a', LOADING);
        TestBed.tick(); // whenStable() would wait for the guard
        expect(text()).toBe('');

        session.set(ANNA);
        await settle();

        expect(text()).toBe('the plant');
        expect(router.url).toBe('/trends?tag=a');
    });

    it.each([
        ['nobody is logged in', result(null)],
        ['the server does not answer', { state: 'error', error: 'why' }],
    ] as const)('goes to the login when %s, and remembers the screen', async (_, session) => {
        const { router, settle, text } = open('/trends?tag=a', session);
        await settle();

        expect(text()).toBe('the login');
        expect(router.url).toBe('/login?returnUrl=%2Ftrends%3Ftag%3Da');
    });

    it('does not ask a user who is logged in for a login', async () => {
        const { router, settle } = open('/login?returnUrl=%2Falarms', ANNA);
        await settle();

        expect(router.url).toBe('/alarms');
    });

    it('goes from the login to the screen the user came from, once somebody is logged in', async () => {
        const { fixture, session, router, settle, text } = open('/trends?tag=a', result(null));
        await settle();
        expect(text()).toBe('the login');

        session.set(ANNA);
        await fixture.whenStable();

        expect(text()).toBe('the plant');
        expect(router.url).toBe('/trends?tag=a');
    });

    it('leaves with a new page when the session ends, so that no value of the plant stays in it', async () => {
        const { fixture, session, replace, settle } = open('/alarms', ANNA);
        await settle();

        session.set(result(null));
        await fixture.whenStable();

        expect(replace).toHaveBeenCalledExactlyOnceWith('/login?returnUrl=%2Falarms');
    });

    it('keeps the screen when only the link is gone', async () => {
        const { fixture, session, replace, settle, text } = open('/alarms', ANNA);
        await settle();

        session.set({ state: 'stale', value: { name: 'Anna Nowak', permissions: ['plant.read'] }, error: 'why' });
        await fixture.whenStable();

        expect(text()).toBe('the plant');
        expect(replace).not.toHaveBeenCalled();
    });
});
