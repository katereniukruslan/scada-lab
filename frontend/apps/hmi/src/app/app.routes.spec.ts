import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { appConfig } from './app.config';
import { routes } from './app.routes';
import { ChannelRegistry } from './core/channels';
import { FakeChannels } from './core/channels/testing/fake-channels';
import { screenMenu } from './core/navigation';

describe('app routes', () => {
    it('puts every screen in the menu: a screen without a route is unreachable', () => {
        const links = screenMenu(routes).flatMap((section) => section.items.map((item) => item.link));

        expect(links).toEqual(['/overview', '/farm-diagram', '/tags', '/lab/faults', '/gallery']);
    });

    it.each(routes.filter((route) => route.loadChildren !== undefined).map((route) => [route.path ?? '']))(
        'opens /%s by its URL with what the app provides, so a service nobody registered fails here',
        async (path) => {
            TestBed.configureTestingModule({
                providers: [
                    ...appConfig.providers,
                    provideHttpClientTesting(),
                    { provide: ChannelRegistry, useClass: FakeChannels },
                ],
            });

            const harness = await RouterTestingHarness.create(`/${path}`);

            expect(TestBed.inject(Router).url).toBe(`/${path}`);
            expect(harness.routeNativeElement).not.toBeNull();
        },
    );
});
