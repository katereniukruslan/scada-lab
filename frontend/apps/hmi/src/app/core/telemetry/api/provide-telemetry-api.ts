import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideApi } from '@scadalab/api-client/telemetry';

/**
 * The generated client calls the same origin: '' instead of its default http://localhost (ADR-0019).
 * In development the dev server proxies /api to the SCADA (apps/hmi/proxy.conf.json); in compose, the web server does.
 */
export function provideTelemetryApi(): EnvironmentProviders {
  return makeEnvironmentProviders([provideApi('')]);
}
