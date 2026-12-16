import { InjectionToken } from '@angular/core';

import type { TelemetryStream } from './telemetry-stream';

export const TELEMETRY_STREAM = new InjectionToken<TelemetryStream>('TelemetryStream');
