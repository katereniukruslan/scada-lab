import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideApi } from '@scadalab/api-client/telemetry';
import { TELEMETRY_STREAM } from '../telemetry-stream';
import { liveTelemetryStream } from './live-telemetry-stream';

/**
 * Both halves of the telemetry transport (ADR-0006): REST for the snapshot, a realtime channel for the changes.
 * The generated client calls the same origin: '' instead of its default http://localhost (ADR-0019).
 * In development the dev server proxies /api and /hubs to the SCADA (apps/hmi/proxy.conf.json); in compose, the web
 * server does.
 */
export function provideTelemetryApi(): EnvironmentProviders {
  return makeEnvironmentProviders([provideApi(''), { provide: TELEMETRY_STREAM, useFactory: liveTelemetryStream }]);
}
