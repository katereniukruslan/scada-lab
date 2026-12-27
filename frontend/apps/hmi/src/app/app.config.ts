import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy, withAutoCleanupInjectors } from '@angular/router';

import { provideApi } from '@scadalab/api';

import { routes } from './app.routes';
import { provideChannels } from './core/channels';
import { CurrentScreen } from './core/navigation';
import { provideDisplay } from './core/theme';
import { utcTime } from './core/time';
import { provideStationLayoutApi } from './domain/station-layout';
import { provideTelemetryApi } from './domain/telemetry';
import { TIME_DISPLAY, type TimeDisplay } from './ui';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes, withAutoCleanupInjectors()),
        { provide: TitleStrategy, useExisting: CurrentScreen },
        provideHttpClient(),
        provideApi(''),
        provideChannels(),
        provideTelemetryApi(),
        provideStationLayoutApi(),
        { provide: TIME_DISPLAY, useFactory: (): TimeDisplay => utcTime() },
        provideDisplay({ density: 'compact', font: 'plex', theme: { initial: 'light', userCanSwitch: true } }),
    ],
};
