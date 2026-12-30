import { inject } from '@angular/core';
import type { Routes } from '@angular/router';

import { loginGuard, plantGuard } from './app.session';
import { provideChannels } from './core/channels';
import { describeScreen, LOGIN_PATH, SCREEN_PATHS } from './core/navigation';
import { SessionStore } from './domain/access';
import { AlarmsStore, provideAlarmsApi } from './domain/alarms';
import { PlantStructureStore, providePlantStructureApi } from './domain/plant-structure';
import { provideTelemetryApi, TelemetryStore } from './domain/telemetry';
import { ROUTE_TEXTS } from './route.texts';

export const routes: Routes = [
    {
        path: LOGIN_PATH,
        ...ROUTE_TEXTS.login,
        canActivate: [loginGuard],
        loadComponent: () => import('./layout/login').then((m) => m.LoginPage),
    },
    {
        path: '',
        canActivate: [plantGuard],
        providers: [
            provideChannels({ reconnectOn: () => inject(SessionStore).loggedIn }),
            provideTelemetryApi(),
            TelemetryStore,
            providePlantStructureApi(),
            PlantStructureStore,
            provideAlarmsApi(),
            AlarmsStore,
        ],
        loadComponent: () => import('./layout/main').then((m) => m.Shell),
        children: [
            {
                path: SCREEN_PATHS.overview,
                ...describeScreen({
                    ...ROUTE_TEXTS.overview,
                    category: 'Operations',
                }),
                loadChildren: () => import('./feature/overview').then((m) => m.OVERVIEW_ROUTES),
            },
            {
                path: SCREEN_PATHS.alarms,
                ...describeScreen({
                    ...ROUTE_TEXTS.alarms,
                    category: 'Operations',
                }),
                loadChildren: () => import('./feature/alarms').then((m) => m.ALARMS_ROUTES),
            },
            {
                path: SCREEN_PATHS.trends,
                ...describeScreen({
                    ...ROUTE_TEXTS.trends,
                    category: 'Operations',
                }),
                loadChildren: () => import('./feature/trends').then((m) => m.TRENDS_ROUTES),
            },
            {
                path: SCREEN_PATHS.tags,
                ...describeScreen({
                    ...ROUTE_TEXTS.tags,
                    category: 'Diagnostics',
                }),
                loadChildren: () => import('./feature/tags').then((m) => m.TAGS_ROUTES),
            },
            {
                path: SCREEN_PATHS.faultInjection,
                ...describeScreen({
                    ...ROUTE_TEXTS.faultInjection,
                    category: 'Lab',
                }),
                loadChildren: () => import('./feature/fault-injection').then((m) => m.FAULT_INJECTION_ROUTES),
            },
            {
                path: SCREEN_PATHS.gallery,
                ...describeScreen({
                    ...ROUTE_TEXTS.gallery,
                    category: 'Lab',
                }),
                loadChildren: () => import('./tmp/gallery').then((m) => m.GALLERY_ROUTES),
            },
            { path: '', pathMatch: 'full', redirectTo: SCREEN_PATHS.overview },
        ],
    },
];
