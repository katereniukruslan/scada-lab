import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DestroyRef, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Subject } from 'rxjs';

import { appConfig } from './app.config';
import { routes } from './app.routes';
import { ChannelRegistry } from './core/channels';
import { FakeChannels } from './core/channels/testing/fake-channels';
import { result } from './core/loadable';
import { screenMenu } from './core/navigation';
import { SessionStore } from './domain/access';
import { TelemetryStore } from './domain/telemetry';

function provideApp(hasAccess = signal(true), loggedIn = new Subject<void>()): void {
    TestBed.configureTestingModule({
        providers: [
            ...appConfig.providers,
            provideHttpClientTesting(),
            {
                provide: SessionStore,
                useValue: {
                    session: signal(result({ name: 'Anna Nowak', permissions: [] })),
                    isChanging: signal(false),
                    changeError: signal(null),
                    may: () => true,
                    isSettled: signal(true),
                    hasAccess,
                    loggedIn,
                },
            },
        ],
    });
    fakeChannels();
}

function fakeChannels(): void {
    // The route has the real connections: a provider of the test bed would be behind it.
    TestBed.inject(Router).resetConfig(
        routes.map((route) =>
            route.providers === undefined
                ? route
                : { ...route, providers: [...route.providers, { provide: ChannelRegistry, useClass: FakeChannels }] },
        ),
    );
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

    it('ACCESS-4: forgets the plant when the session ends, and starts over with the next one', async () => {
        const hasAccess = signal(true);
        provideApp(hasAccess);
        const harness = await RouterTestingHarness.create('/tags');
        const plant = () => harness.routeDebugElement?.injector.get(TelemetryStore);
        const first = plant();
        expect(first).toBeDefined();
        expect(TestBed.inject(TelemetryStore, null, { optional: true })).toBeNull();
        let destroyed = false;
        harness.routeDebugElement?.injector
            .get(EnvironmentInjector)
            .get(DestroyRef)
            .onDestroy(() => (destroyed = true));

        hasAccess.set(false);
        await harness.fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Ftags');
        expect(destroyed).toBe(true);

        hasAccess.set(true);
        await harness.fixture.whenStable();
        expect(TestBed.inject(Router).url).toBe('/tags');
        expect(plant()).not.toBe(first);
    });

    it('opens the connections anew for the next user', async () => {
        const loggedIn = new Subject<void>();
        provideApp(signal(true), loggedIn);
        const harness = await RouterTestingHarness.create('/alarms');
        const channels = harness.routeDebugElement?.injector.get(ChannelRegistry);

        if (!(channels instanceof FakeChannels)) throw new Error('The route has other channels.');

        loggedIn.next();

        expect(channels.reconnected).toContain('/hubs/alarms');
    });

    it('goes to the login as soon as a request is refused because the session has ended', async () => {
        TestBed.configureTestingModule({ providers: [...appConfig.providers, provideHttpClientTesting()] });
        fakeChannels();
        const http = TestBed.inject(HttpTestingController);
        const opened = RouterTestingHarness.create('/alarms');
        http.expectOne('/api/v1/session').flush({ name: 'Anna Nowak', permissions: ['plant.read'] });
        const harness = await opened;
        const refused = { status: 401, statusText: 'Unauthorized' };

        http.expectOne(({ url }) => url.endsWith('/alarms/log')).flush(null, refused);
        http.expectOne('/api/v1/session').flush(null, refused);
        await harness.fixture.whenStable();

        expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Falarms');
    });
});
