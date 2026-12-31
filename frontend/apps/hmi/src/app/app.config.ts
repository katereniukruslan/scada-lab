import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy, withAutoCleanupInjectors } from '@angular/router';

import { provideApi } from '@scadalab/api';

import { provideSessionWatcher } from './app.guards';
import { routes } from './app.routes';
import { CurrentScreen } from './core/navigation';
import { unauthorizedInterceptor } from './core/requests';
import { provideAppearance } from './core/theme';
import { workstationTimeFormat } from './core/time';
import { provideAccessApi } from './domain/access';
import { TIME_FORMAT, type TimeFormat } from './ui';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes, withAutoCleanupInjectors()),
        { provide: TitleStrategy, useExisting: CurrentScreen },
        provideHttpClient(withInterceptors([unauthorizedInterceptor])),
        provideApi(''),
        provideAccessApi(),
        provideSessionWatcher(),
        { provide: TIME_FORMAT, useValue: workstationTimeFormat satisfies TimeFormat },
        provideAppearance({
            density: 'standard',
            font: 'plex',
            theme: { initial: 'light', userCanSwitch: true },
        }),
    ],
};
