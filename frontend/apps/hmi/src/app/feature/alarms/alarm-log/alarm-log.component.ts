import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Loadable } from '../../../core/loadable';
import { ALARM_PARAMS } from '../../../core/navigation';
import type { AlarmLogPage } from '../../../domain/alarms';
import { PriorityMark, TIME_DISPLAY, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, TRANSITION_TEXTS } from '../alarms.texts';

/** One page of the log. The page is in the URL: the link shows a colleague the same lines. */
@Component({
    selector: 'hmi-alarm-log',
    imports: [PriorityMark, RouterLink, Timestamp],
    templateUrl: './alarm-log.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-log.style.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmLog {
    private readonly display = inject(TIME_DISPLAY);

    public readonly page = input.required<Loadable<AlarmLogPage>>();
    public readonly isNewest = input.required<boolean>();

    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly transitions = TRANSITION_TEXTS;

    /** `null` removes the parameter: the newest page has none. */
    protected paramsOf(before: number | null): Record<string, number | null> {
        return { [ALARM_PARAMS.before]: before };
    }

    protected zone(): string {
        return this.display.zoneName(new Date());
    }
}
