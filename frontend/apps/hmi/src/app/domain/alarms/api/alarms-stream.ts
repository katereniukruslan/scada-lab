import { inject, InjectionToken } from '@angular/core';

import type { Observable } from 'rxjs';

import { ChannelRegistry, type LiveFeed, type ParseResult } from '../../../core/channels';
import type { AlarmList } from '../model/alarm';
import { parseAlarmsChanged } from './alarm.schema';

const CHANNEL_PATH = '/hubs/alarms';
const ALARMS_CHANGED = 'AlarmsChanged';
const ALARM_LOG_WRITTEN = 'AlarmLogWritten';

export interface AlarmsStream extends LiveFeed<ParseResult<AlarmList>> {
    readonly logWritten: Observable<unknown>;
}

export const ALARMS_STREAM = new InjectionToken<AlarmsStream>('AlarmsStream');

export function liveAlarmsStream(): AlarmsStream {
    const channel = inject(ChannelRegistry).open(CHANNEL_PATH);

    return { ...channel.feed(ALARMS_CHANGED, parseAlarmsChanged), logWritten: channel.messages(ALARM_LOG_WRITTEN) };
}
