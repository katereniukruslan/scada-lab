import { computed, inject, type Signal } from '@angular/core';

import { merge } from 'rxjs';

import { refreshedResource, staleUnlessConnected } from '../../../core/channels';
import { mapLoadable, type Loadable } from '../../../core/loadable';
import { ALARMS_STREAM } from '../api/alarms-stream';
import { AlarmsApi } from '../api/alarms.api';
import type { AlarmLogLine } from '../model/alarm';
import { describeAlarmLogError } from './describe-alarm-error';

const PAGE_SIZE = 25;

export interface AlarmLogPage {
    readonly lines: readonly AlarmLogLine[];
    readonly olderThan: number | null;
}

export function alarmLogResource(before: Signal<number | null>): Signal<Loadable<AlarmLogPage>> {
    const api = inject(AlarmsApi);
    const stream = inject(ALARMS_STREAM);
    const answer = refreshedResource({
        params: computed(() => ({ before: before() })),
        // One line more than a page shows: it says whether there is an older page.
        load: (params) => api.getLog(params.before, PAGE_SIZE + 1),
        describeError: describeAlarmLogError,
        mayChange: (params) => params.before === null,
        refreshOn: merge(stream.connected, stream.logWritten),
    });
    // Nothing asks while nothing new is announced, so only the connection tells whether the newest page still is the newest.
    const isLost = computed(() => before() === null && stream.state() === 'disconnected');

    return computed(() => mapLoadable(staleUnlessConnected(answer(), isLost() ? 'disconnected' : 'connected'), toPage));
}

function toPage(answer: readonly AlarmLogLine[]): AlarmLogPage {
    const lines = answer.slice(0, PAGE_SIZE);

    return { lines, olderThan: answer.length > PAGE_SIZE ? (lines.at(-1)?.id ?? null) : null };
}
