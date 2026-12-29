import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DestroyRef, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { appConfig } from './app.config';
import { routes } from './app.routes';
import { PageLoad } from './core/browser';
import { ChannelRegistry } from './core/channels';
import { FakeChannels } from './core/channels/testing/fake-channels';
import { result } from './core/loadable';
import { screenMenu } from './core/navigation';
import { SessionStore } from './domain/access';

function provideApp(hasAccess = signal(true)): void {
    TestBed.configureTestingModule({
        providers: [
            ...appConfig.providers,
            provideHttpClientTesting(),
            { provide: ChannelRegistry, useClass: FakeChannels },
            {
                provide: SessionStore,
                useValue: {
                    session: signal(result({ name: 'Anna Nowak', permissions: [] })),
                    isChanging: signal(false),
                    changeError: signal(null),
                    may: () => true,
                    isSettled: signal(true),
                    hasAccess,
                },
            },
        ],
    });
}

const screens = routes.flatMap((route) => route.children ?? []);

describe('app routes', () => {
    it('puts every screen in the menu: a screen without a route is unreachable', () => {
        const links = screenMenu(routes).flatMap((section) => section.items.map((item) => item.link));

        expect(links).toEqual(['/overview', '/alarms', '/trends', '/tags', '/lab/faults', '/gallery']);
    });

    it.each(screens.filter((route) => route.loadChildren !== undefined).map((route) => [route.path ?? '']))(
        'opens /%s by its URL with what the app provides, so a service nobody registered fails here',
        async (path) => {
            provideApp();
            const harness = await RouterTestingHarness.create(`/${path}`);

            expect(TestBed.inject(Router).url).toBe(`/${path}`);
            expect(harness.routeNativeElement?.querySelector('main router-outlet + *')).not.toBeNull();
        },
    );

    it('destroys the services of a route when the user leaves it', async () => {
        provideApp();
        const harness = await RouterTestingHarness.create('/lab/faults');
        const routeLifetime = harness.routeDebugElement
            ?.query(By.css('main router-outlet + *'))
            .injector.get(EnvironmentInjector)
            .get(DestroyRef);
        let destroyed = false;
        routeLifetime?.onDestroy(() => (destroyed = true));

        await harness.navigateByUrl('/tags');

        expect(destroyed).toBe(true);
    });

    it('watches the session: without its provider in app.config.ts nobody would', async () => {
        const hasAccess = signal(true);
        provideApp(hasAccess);
        const replace = vi.spyOn(TestBed.inject(PageLoad), 'replace').mockReturnValue();
        const harness = await RouterTestingHarness.create('/tags');

        hasAccess.set(false);
        await harness.fixture.whenStable();

        expect(replace).toHaveBeenCalledExactlyOnceWith('/login?returnUrl=%2Ftags');
    });
});
