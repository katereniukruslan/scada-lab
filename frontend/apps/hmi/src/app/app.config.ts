import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy } from '@angular/router';

import { provideUiKit } from '@scadalab/ui-kit';

import { routes } from './app.routes';
import { provideChannels } from './core/channels';
import { CurrentScreen } from './core/navigation';
import { provideTelemetryApi } from './domain/telemetry';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes),
        { provide: TitleStrategy, useExisting: CurrentScreen },
        provideHttpClient(),
        provideChannels(),
        provideTelemetryApi(),
        // The kit's theme and icons belong to the whole document, so the composition root wires them (ADR-0022).
        provideUiKit(),
    ],
};
