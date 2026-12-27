import { computed, inject, type Signal } from '@angular/core';

import { refreshedResource } from '../../../core/channels';
import { mapLoadable, type Loadable } from '../../../core/loadable';
import { AlarmsApi } from '../api/alarms.api';
import type { AlarmLogLine } from '../model/alarm';
import { describeAlarmLogError } from './describe-alarm-error';

const PAGE_SIZE = 25;

export interface AlarmLogPage {
    readonly lines: readonly AlarmLogLine[];
    /** The `before` of the next older page; `null` on the last one. */
    readonly olderThan: number | null;
}

/**
 * One page of the log. The newest page (`before` is `null`) is kept up to date; an older one never changes, so it is
 * read once. Call it in an injection context.
 */
export function alarmLogResource(before: Signal<number | null>): Signal<Loadable<AlarmLogPage>> {
    const api = inject(AlarmsApi);
    const answer = refreshedResource({
        params: computed(() => ({ before: before() })),
        // One line more than a page shows: it says whether there is an older page.
        load: (params) => api.getLog(params.before, PAGE_SIZE + 1),
        describeError: describeAlarmLogError,
        mayChange: (params) => params.before === null,
    });

    return computed(() => mapLoadable(answer(), toPage));
}

function toPage(answer: readonly AlarmLogLine[]): AlarmLogPage {
    const lines = answer.slice(0, PAGE_SIZE);

    return { lines, olderThan: answer.length > PAGE_SIZE ? (lines.at(-1)?.id ?? null) : null };
}
