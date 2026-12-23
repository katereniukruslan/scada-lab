import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { routes } from './app.routes';
import { screenMenu } from './core/navigation';

describe('app routes', () => {
    it('puts every screen in the menu: a screen without a route is unreachable', () => {
        const links = screenMenu(routes).flatMap((section) => section.items.map((item) => item.link));

        expect(links).toEqual(['/overview', '/farm-diagram', '/tags', '/lab/faults', '/gallery']);
    });

    it.each(routes.filter((route) => route.loadChildren !== undefined).map((route) => [route.path ?? '']))(
        'opens /%s by its URL',
        async (path) => {
            TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
            const router = TestBed.inject(Router);

            await expect(router.navigateByUrl(`/${path}`)).resolves.toBe(true);
            expect(router.url).toBe(`/${path}`);
        },
    );
});
