import { inject, Injectable, provideEnvironmentInitializer, type EnvironmentProviders } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, type CanActivateFn } from '@angular/router';

import { filter, map, merge, pairwise, take } from 'rxjs';

import { loginUrl } from './core/navigation';
import { SessionStore } from './domain/access';

export const plantGuard: CanActivateFn = (_route, { url }) => {
    const router = inject(Router);

    return whetherHasAccess().pipe(map((hasAccess) => hasAccess || loginUrl.create(router, url)));
};

export const loginGuard: CanActivateFn = ({ queryParamMap }) => {
    const router = inject(Router);

    return whetherHasAccess().pipe(
        map((hasAccess) => !hasAccess || router.parseUrl(loginUrl.returnUrl(queryParamMap))),
    );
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

    public constructor() {
        const hasAccess = toObservable(this.session.hasAccess);
        const arrived = this.router.events.pipe(filter((event) => event instanceof NavigationEnd));

        merge(hasAccess, arrived)
            .pipe(
                filter(() => this.session.hasAccess() && loginUrl.matches(this.router.url)),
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

        void this.router.navigateByUrl(loginUrl.returnUrl(queryParamMap), { replaceUrl: true });
    }

    private leave(): void {
        void this.router.navigateByUrl(loginUrl.create(this.router, this.router.url), { replaceUrl: true });
    }
}

export function provideSessionWatcher(): EnvironmentProviders {
    return provideEnvironmentInitializer(() => {
        inject(SessionWatcher);
    });
}
