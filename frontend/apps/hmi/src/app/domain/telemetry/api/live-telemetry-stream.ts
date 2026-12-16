import { inject } from '@angular/core';

import { ChannelRegistry } from '../../../core/channels';
import { parseTagChanged } from './hub-messages';
import type { TelemetryStream } from './telemetry-stream';

// Contract: docs/api/telemetry-hub-changelog.md, telemetry hub 1.0.0 (TelemetryHub.Route, ITelemetryClient.TagChanged).
const CHANNEL_PATH = '/hubs/telemetry';
const TAG_CHANGED = 'TagChanged';

/** The telemetry stream over its live channel; messages are checked at the trust boundary (ADR-0015). */
export function liveTelemetryStream(): TelemetryStream {
    return inject(ChannelRegistry).open(CHANNEL_PATH).feed(TAG_CHANGED, parseTagChanged);
}
