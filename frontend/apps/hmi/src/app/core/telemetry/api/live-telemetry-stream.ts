import { inject } from '@angular/core';
import { RealtimeChannels } from '../../realtime';
import type { TelemetryStream } from '../telemetry-stream';
import { parseTagChanged } from './hub-messages';

// Contract: docs/api/telemetry-hub-changelog.md, telemetry hub 1.0.0 (TelemetryHub.Route, ITelemetryClient.TagChanged).
const CHANNEL_PATH = '/hubs/telemetry';
const TAG_CHANGED = 'TagChanged';

/** The telemetry stream over its realtime channel; messages are checked at the trust boundary (ADR-0015). */
export function liveTelemetryStream(): TelemetryStream {
  return inject(RealtimeChannels).open(CHANNEL_PATH).feed(TAG_CHANGED, parseTagChanged);
}
