import type { Routes } from '@angular/router';

import { describeScreen } from './core/navigation';
import { ROUTE_TEXTS } from './route.texts';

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
        path: 'farm-diagram',
        ...describeScreen({
            ...ROUTE_TEXTS.farmDiagram,
            category: 'Operations',
        }),
        loadChildren: () => import('./feature/farm-diagram').then((m) => m.FARM_DIAGRAM_ROUTES),
    },
    {
        path: 'tags',
        ...describeScreen({
            ...ROUTE_TEXTS.tags,
            category: 'Diagnostics',
        }),
        loadChildren: () => import('./feature/tags').then((m) => m.TAGS_ROUTES),
    },
    {
        path: 'lab/faults',
        ...describeScreen({
            ...ROUTE_TEXTS.faultInjection,
            category: 'Lab',
        }),
        loadChildren: () => import('./feature/fault-injection').then((m) => m.FAULT_INJECTION_ROUTES),
    },
    {
        path: 'gallery',
        ...describeScreen({
            ...ROUTE_TEXTS.gallery,
            category: 'Lab',
        }),
        loadChildren: () => import('./tmp/gallery').then((m) => m.GALLERY_ROUTES),
    },
    { path: '', pathMatch: 'full', redirectTo: 'overview' },
];
