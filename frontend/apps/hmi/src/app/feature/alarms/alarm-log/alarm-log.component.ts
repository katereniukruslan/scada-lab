import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Loadable } from '../../../core/loadable';
import { ALARM_PARAMS } from '../../../core/navigation';
import type { AlarmLogPage } from '../../../domain/alarms';
import { Loaded } from '../../../pattern/loadable';
import { injectZoneName } from '../../../pattern/zone-name';
import { PriorityMark, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, TRANSITION_TEXTS } from '../alarms.texts';

function pageLink(text: string, before: number | null) {
    return { text, params: { [ALARM_PARAMS.before]: before } };
}

@Component({
    selector: 'hmi-alarm-log',
    imports: [Loaded, PriorityMark, RouterLink, Timestamp],
    templateUrl: './alarm-log.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-log.style.css'],
    host: { class: 'hmi-table-frame' },
})
export class AlarmLog {
    public readonly page = input.required<Loadable<AlarmLogPage>>();
    public readonly isNewest = input.required<boolean>();

    protected readonly zone = injectZoneName();
    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly transitions = TRANSITION_TEXTS;

    protected readonly lines = computed(() => Loadable.map(this.page(), ({ lines }) => lines));
    protected readonly links = computed(() => {
        const older = Loadable.lastKnownOr(this.page(), null)?.olderThan ?? null;

        return [
            ...(this.isNewest() ? [] : [pageLink(ALARMS_TEXTS.newest, null)]),
            ...(older === null ? [] : [pageLink(ALARMS_TEXTS.older, older)]),
        ];
    });
}
