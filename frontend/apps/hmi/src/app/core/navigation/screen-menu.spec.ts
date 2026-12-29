import type { Route } from '@angular/router';

import { describeScreen } from './describe-screen';
import { screenMenu } from './screen-menu';

const lazy = (): Promise<never> => new Promise<never>(() => undefined);

describe('screenMenu', () => {
    it('lists a described screen under its category, linked to its path', () => {
        const routes: Route[] = [
            {
                path: 'tags',
                ...describeScreen({ title: 'Tags', description: 'd', category: 'Diagnostics' }),
                loadChildren: lazy,
            },
        ];

        expect(screenMenu(routes)).toEqual([{ category: 'Diagnostics', items: [{ title: 'Tags', link: '/tags' }] }]);
    });

    it('finds the screens inside a frame', () => {
        const tags = { path: 'tags', ...describeScreen({ title: 'Tags', description: 'd', category: 'Diagnostics' }) };

        expect(
            screenMenu([
                { path: 'login', title: 'Log in' },
                { path: '', children: [tags] },
            ]),
        ).toEqual([{ category: 'Diagnostics', items: [{ title: 'Tags', link: '/tags' }] }]);
    });

    it('orders categories as ADR-0023 does, not as the routes are written, and leaves empty ones out', () => {
        const routes: Route[] = [
            { path: 'tags', ...describeScreen({ title: 'Tags', description: 'd', category: 'Diagnostics' }) },
            { path: 'overview', ...describeScreen({ title: 'Overview', description: 'd', category: 'Operations' }) },
        ];

        expect(screenMenu(routes).map((section) => section.category)).toEqual(['Operations', 'Diagnostics']);
    });

    it('gives no menu item to a route that is not a screen: a redirect, a bare path, an unknown category', () => {
        const routes: Route[] = [
            { path: '', pathMatch: 'full', redirectTo: 'tags' },
            { path: 'bare', title: 'Bare' },
            { path: 'odd', title: 'Odd', data: { category: 'Elsewhere' } },
        ];

        expect(screenMenu(routes)).toEqual([]);
    });
});
