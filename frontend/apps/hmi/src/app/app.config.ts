import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy, withAutoCleanupInjectors } from '@angular/router';

import { provideApi } from '@scadalab/api';

import { provideDisplay } from './app.display';
import { routes } from './app.routes';
import { provideChannels } from './core/channels';
import { CurrentScreen } from './core/navigation';
import { provideAlarmsApi } from './domain/alarms';
import { provideStationLayoutApi } from './domain/station-layout';
import { provideTelemetryApi } from './domain/telemetry';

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
        provideAlarmsApi(),
        provideDisplay({
            density: 'compact',
            font: 'plex',
            theme: { initial: 'light', userCanSwitch: true },
            time: 'local',
        }),
    ],
};
