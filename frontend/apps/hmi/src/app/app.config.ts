import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy, withAutoCleanupInjectors } from '@angular/router';

import { provideApi } from '@scadalab/api';

import { provideDisplay } from './app.display';
import { routes } from './app.routes';
import { provideSessionWatcher } from './app.session';
import { provideChannels } from './core/channels';
import { CurrentScreen } from './core/navigation';
import { provideAccessApi } from './domain/access';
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
        provideAccessApi(),
        provideSessionWatcher(),
        provideTelemetryApi(),
        provideStationLayoutApi(),
        provideAlarmsApi(),
        provideDisplay({
            density: 'standard',
            font: 'plex',
            theme: { initial: 'light', userCanSwitch: true },
            time: 'local',
        }),
    ],
};
