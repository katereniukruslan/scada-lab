import { inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type ActivatedRouteSnapshot, type RouterStateSnapshot } from '@angular/router';

import { CATEGORY, DESCRIPTION, PRODUCT_NAME, SCREEN_CATEGORIES, type ScreenInfo } from './screen';

@Injectable({ providedIn: 'root' })
export class CurrentScreen extends TitleStrategy {
    private readonly title = inject(Title);

    private readonly shown = signal<ScreenInfo | null>(null);

    public readonly info = this.shown.asReadonly();

    public override updateTitle(snapshot: RouterStateSnapshot): void {
        const title = this.buildTitle(snapshot);

        if (title === undefined) {
            this.shown.set(null);
            this.title.setTitle(PRODUCT_NAME);

            return;
        }

        const data = dataOf(snapshot);
        const description: unknown = data[DESCRIPTION];
        const category: unknown = data[CATEGORY];

        this.shown.set({
            title,
            description: typeof description === 'string' ? description : null,
            category: SCREEN_CATEGORIES.find((known) => known === category) ?? null,
        });

        this.title.setTitle(`${title} · ${PRODUCT_NAME}`);
    }
}

function dataOf(snapshot: RouterStateSnapshot): Readonly<Record<string, unknown>> {
    let route: ActivatedRouteSnapshot = snapshot.root;
    while (route.firstChild !== null) {
        route = route.firstChild;
    }

    return route.data;
}
