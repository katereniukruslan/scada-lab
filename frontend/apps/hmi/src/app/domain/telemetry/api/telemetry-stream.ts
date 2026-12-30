import { InjectionToken } from '@angular/core';

import type { LiveFeed, ParseResult } from '../../../core/channels';
import type { TagChanges } from '../model/tag';

export type TelemetryStream = LiveFeed<ParseResult<TagChanges>>;

export const TELEMETRY_STREAM = new InjectionToken<TelemetryStream>('TELEMETRY_STREAM');
