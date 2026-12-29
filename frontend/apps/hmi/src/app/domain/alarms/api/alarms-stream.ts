import { inject, InjectionToken } from '@angular/core';

import type { Observable } from 'rxjs';

import { ChannelRegistry, type LiveFeed, type ParseResult } from '../../../core/channels';
import type { AlarmList } from '../model/alarm';
import { parseAlarmsChanged } from './alarm.schema';

const CHANNEL_PATH = '/hubs/alarms';
const ALARMS_CHANGED = 'AlarmsChanged';
const ALARM_LOG_WRITTEN = 'AlarmLogWritten';

export interface AlarmsStream extends LiveFeed<ParseResult<AlarmList>> {
    /** New lines are in the log now. The list comes before its line is there. */
    readonly logWritten: Observable<unknown>;
}

export const ALARMS_STREAM = new InjectionToken<AlarmsStream>('AlarmsStream');

/** The hub sends every change to every client: there is nothing to subscribe to. */
export function liveAlarmsStream(): AlarmsStream {
    const channel = inject(ChannelRegistry).open(CHANNEL_PATH);

    return { ...channel.feed(ALARMS_CHANGED, parseAlarmsChanged), logWritten: channel.messages(ALARM_LOG_WRITTEN) };
}
