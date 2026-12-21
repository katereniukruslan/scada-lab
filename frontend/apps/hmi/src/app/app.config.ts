import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy } from '@angular/router';

import { routes } from './app.routes';
import { provideChannels } from './core/channels';
import { CurrentScreen } from './core/navigation';
import { provideDisplay } from './core/theme';
import { provideTelemetryApi } from './domain/telemetry';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes),
        { provide: TitleStrategy, useExisting: CurrentScreen },
        provideHttpClient(),
        provideChannels(),
        provideTelemetryApi(),
        provideDisplay({ density: 'compact', font: 'plex', theme: { initial: 'light', userCanSwitch: true } }),
    ],
};
