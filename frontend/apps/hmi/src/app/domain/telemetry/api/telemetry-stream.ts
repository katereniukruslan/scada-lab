import { InjectionToken } from '@angular/core';

import type { LiveFeed } from '../../../core/channels';
import type { TagDelta } from '../model/tag-messages';
import type { ParseResult } from './hub-messages';

/**
 * The live half of ADR-0006: tag changes pushed by the server; a malformed message is a failed parse, not a thrown
 * error. The snapshot half is TelemetryApi.
 * Design: dependency inversion — TagStore depends on this port; a live channel is one implementation, a test fake
 * another, a replay of recorded changes later a third.
 */
export type TelemetryStream = LiveFeed<ParseResult<TagDelta>>;

export const TELEMETRY_STREAM = new InjectionToken<TelemetryStream>('TelemetryStream');
