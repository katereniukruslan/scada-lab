import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { provideApi } from '@scadalab/api-client/telemetry';

import { liveTelemetryStream } from './live-telemetry-stream';
import { TELEMETRY_STREAM } from './telemetry-stream';

export function provideTelemetryApi(): EnvironmentProviders {
    return makeEnvironmentProviders([provideApi(''), { provide: TELEMETRY_STREAM, useFactory: liveTelemetryStream }]);
}
