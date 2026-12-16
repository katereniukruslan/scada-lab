import { inject } from '@angular/core';

import { ChannelRegistry } from '../../../core/channels';
import { parseTagChanged } from './tag.schema';
import type { TelemetryStream } from './telemetry-stream';

const CHANNEL_PATH = '/hubs/telemetry';
const TAG_CHANGED = 'TagChanged';

export function liveTelemetryStream(): TelemetryStream {
    return inject(ChannelRegistry).open(CHANNEL_PATH).feed(TAG_CHANGED, parseTagChanged);
}
