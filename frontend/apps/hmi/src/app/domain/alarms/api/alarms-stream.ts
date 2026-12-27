import { inject, InjectionToken } from '@angular/core';

import { ChannelRegistry, type LiveFeed, type ParseResult } from '../../../core/channels';
import type { AlarmList } from '../model/alarm';
import { parseAlarmsChanged } from './alarm.schema';

const CHANNEL_PATH = '/hubs/alarms';
const ALARMS_CHANGED = 'AlarmsChanged';

export type AlarmsStream = LiveFeed<ParseResult<AlarmList>>;

export const ALARMS_STREAM = new InjectionToken<AlarmsStream>('AlarmsStream');

/** The hub sends every change to every client: there is nothing to subscribe to. */
export function liveAlarmsStream(): AlarmsStream {
    return inject(ChannelRegistry).open(CHANNEL_PATH).feed(ALARMS_CHANGED, parseAlarmsChanged);
}
