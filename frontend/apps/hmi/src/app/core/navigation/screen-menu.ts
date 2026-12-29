import type { Route } from '@angular/router';

import { CATEGORY, SCREEN_CATEGORIES, type ScreenCategory } from './screen';

export interface MenuItem {
    readonly title: string;
    readonly link: string;
}

export interface MenuSection {
    readonly category: ScreenCategory;
    readonly items: readonly MenuItem[];
}

/** Of the described routes, also of those inside a frame: a route without a path of its own. */
export function screenMenu(routes: readonly Route[]): readonly MenuSection[] {
    const items = routes
        .flatMap((route) => (route.path === '' ? (route.children ?? []) : [route]))
        .flatMap((route) => {
            const category = categoryOf(route);
            const { path, title } = route;

            return category !== null && typeof title === 'string' && path !== undefined
                ? [{ category, title, link: `/${path}` }]
                : [];
        });

    return SCREEN_CATEGORIES.map((category) => ({
        category,
        items: items.filter((item) => item.category === category).map(({ title, link }) => ({ title, link })),
    })).filter((section) => section.items.length > 0);
}

function categoryOf(route: Route): ScreenCategory | null {
    const value: unknown = route.data?.[CATEGORY];

    return SCREEN_CATEGORIES.find((category) => category === value) ?? null;
}
