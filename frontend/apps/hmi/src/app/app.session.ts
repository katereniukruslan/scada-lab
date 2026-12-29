import { inject, Injectable, provideEnvironmentInitializer, type EnvironmentProviders } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, type CanActivateFn } from '@angular/router';

import { filter, map, merge, pairwise, take } from 'rxjs';

import { PageLoad } from './core/browser';
import { isLoginAddress, loginAddress, returnUrlOf } from './core/navigation';
import { SessionStore } from './domain/access';

export const plantGuard: CanActivateFn = (_route, { url }) => {
    const router = inject(Router);

    return whetherHasAccess().pipe(map((hasAccess) => hasAccess || loginAddress(router, url)));
};

export const loginGuard: CanActivateFn = ({ queryParamMap }) => {
    const router = inject(Router);

    return whetherHasAccess().pipe(map((hasAccess) => !hasAccess || router.parseUrl(returnUrlOf(queryParamMap))));
};

function whetherHasAccess() {
    const session = inject(SessionStore);

    return toObservable(session.isSettled).pipe(
        filter(Boolean),
        take(1),
        map(() => session.hasAccess()),
    );
}

@Injectable({ providedIn: 'root' })
export class SessionWatcher {
    private readonly session = inject(SessionStore);
    private readonly router = inject(Router);
    private readonly page = inject(PageLoad);

    public constructor() {
        const hasAccess = toObservable(this.session.hasAccess);
        const arrived = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));

        merge(hasAccess, arrived)
            .pipe(
                filter(() => this.session.hasAccess() && isLoginAddress(this.router.url)),
                takeUntilDestroyed(),
            )
            .subscribe(() => {
                this.enter();
            });

        hasAccess
            .pipe(
                pairwise(),
                filter(([before, now]) => before && !now),
                takeUntilDestroyed(),
            )
            .subscribe(() => {
                this.leave();
            });
    }

    private enter(): void {
        const { queryParamMap } = this.router.parseUrl(this.router.url);

        void this.router.navigateByUrl(returnUrlOf(queryParamMap), { replaceUrl: true });
    }

    private leave(): void {
        this.page.replace(this.router.serializeUrl(loginAddress(this.router, this.router.url)));
    }
}

export function provideSessionWatcher(): EnvironmentProviders {
    return provideEnvironmentInitializer(() => {
        inject(SessionWatcher);
    });
}
