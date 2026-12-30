import { inject, InjectionToken } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, type Params } from '@angular/router';

interface PageUrl {
    readonly queryParam: (name: string) => string | null;
    readonly changeQuery: (params: Params) => void;
}

export const PAGE_URL = new InjectionToken<PageUrl>('PageUrl', {
    factory: () => {
        const router = inject(Router);
        const params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

        return {
            queryParam: (name) => params().get(name),
            changeQuery: (queryParams) => {
                void router.navigate([], { queryParams, queryParamsHandling: 'merge' });
            },
        };
    },
});
