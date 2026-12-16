import type { Routes } from '@angular/router';

import { describeScreen } from './core/navigation';
import { ROUTE_TEXTS } from './route-texts';

// Features are loaded lazily; a static import of a feature fails lint (ADR-0021). A screen's title and description
// live here, next to its path; the shell renders them (ADR-0023).
export const routes: Routes = [
    {
        path: 'overview',
        ...describeScreen({
            ...ROUTE_TEXTS.overview,
            category: 'Operations',
        }),
        loadChildren: () => import('./feature/overview').then((m) => m.OVERVIEW_ROUTES),
    },
    {
        path: 'tags',
        ...describeScreen({
            ...ROUTE_TEXTS.tags,
            category: 'Diagnostics',
        }),
        loadChildren: () => import('./feature/tags').then((m) => m.TAGS_ROUTES),
    },
    { path: '', pathMatch: 'full', redirectTo: 'overview' },
];
