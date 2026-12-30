import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { lastKnownOr, mapLoadable, type Loadable } from '../../../core/loadable';
import { ALARM_PARAMS } from '../../../core/navigation';
import type { AlarmLogPage } from '../../../domain/alarms';
import { Loaded } from '../../../pattern/data-status';
import { injectZoneName, PriorityMark, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, TRANSITION_TEXTS } from '../alarms.texts';

/** One page of the log. The page is in the URL: the link shows a colleague the same lines. */
@Component({
    selector: 'hmi-alarm-log',
    imports: [Loaded, PriorityMark, RouterLink, Timestamp],
    templateUrl: './alarm-log.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-log.style.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmLog {
    public readonly page = input.required<Loadable<AlarmLogPage>>();
    public readonly isNewest = input.required<boolean>();

    protected readonly zone = injectZoneName();
    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly transitions = TRANSITION_TEXTS;

    protected readonly lines = computed(() => mapLoadable(this.page(), ({ lines }) => lines));
    protected readonly olderThan = computed(() => lastKnownOr(this.page(), null)?.olderThan ?? null);

    /** `null` removes the parameter: the newest page has none. */
    protected paramsOf(before: number | null): Record<string, number | null> {
        return { [ALARM_PARAMS.before]: before };
    }
}
