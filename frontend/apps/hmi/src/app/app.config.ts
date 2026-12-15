import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter } from '@angular/router';
import { provideUiKit } from '@scadalab/ui-kit';
import { routes } from './app.routes';
import { provideRealtime } from './core/realtime';
import { CurrentScreen } from './core/screen';
import { provideTelemetryApi } from './core/telemetry';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useExisting: CurrentScreen },
    provideHttpClient(),
    provideRealtime(),
    provideTelemetryApi(),
    // The kit's theme and icons belong to the whole document, so the composition root wires them (ADR-0022).
    provideUiKit(),
  ],
};
