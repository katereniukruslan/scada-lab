import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { TelemetryService } from '@scadalab/api/telemetry';

import { liveTelemetryStream } from './live-telemetry-stream';
import { TELEMETRY_STREAM } from './telemetry-stream';
import { TelemetryApi } from './telemetry.api';

export function provideTelemetryApi(): EnvironmentProviders {
    return makeEnvironmentProviders([
        TelemetryService,
        TelemetryApi,
        { provide: TELEMETRY_STREAM, useFactory: liveTelemetryStream },
    ]);
}
