import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DestroyRef, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { appConfig } from './app.config';
import { routes } from './app.routes';
import { ChannelRegistry } from './core/channels';
import { FakeChannels } from './core/channels/testing/fake-channels';
import { screenMenu } from './core/navigation';

function provideApp(): void {
    TestBed.configureTestingModule({
        providers: [
            ...appConfig.providers,
            provideHttpClientTesting(),
            { provide: ChannelRegistry, useClass: FakeChannels },
        ],
    });
}

describe('app routes', () => {
    it('puts every screen in the menu: a screen without a route is unreachable', () => {
        const links = screenMenu(routes).flatMap((section) => section.items.map((item) => item.link));

        expect(links).toEqual(['/overview', '/alarms', '/trends', '/tags', '/lab/faults', '/gallery']);
    });

    it.each(routes.filter((route) => route.loadChildren !== undefined).map((route) => [route.path ?? '']))(
        'opens /%s by its URL with what the app provides, so a service nobody registered fails here',
        async (path) => {
            provideApp();
            const harness = await RouterTestingHarness.create(`/${path}`);

            expect(TestBed.inject(Router).url).toBe(`/${path}`);
            expect(harness.routeNativeElement).not.toBeNull();
        },
    );

    it('destroys the services of a route when the user leaves it', async () => {
        provideApp();
        const harness = await RouterTestingHarness.create('/lab/faults');
        const routeLifetime = harness.routeDebugElement?.injector.get(EnvironmentInjector).get(DestroyRef);
        let destroyed = false;
        routeLifetime?.onDestroy(() => (destroyed = true));

        await harness.navigateByUrl('/tags');

        expect(destroyed).toBe(true);
    });
});
