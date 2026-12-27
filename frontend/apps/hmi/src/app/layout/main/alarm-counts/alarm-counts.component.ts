import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Loadable } from '../../../core/loadable';
import { screenLink } from '../../../core/navigation';
import { ALARM_PRIORITIES, type AlarmCount, type AlarmPriority } from '../../../domain/alarms';
import { PriorityMark } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

/** How many alarms there are, from any screen (ADR-0023). A filled mark: at least one is not acknowledged. */
@Component({
    selector: 'hmi-alarm-counts',
    imports: [PriorityMark, RouterLink],
    templateUrl: './alarm-counts.template.html',
    styleUrl: './alarm-counts.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmCounts {
    public readonly counts = input.required<Loadable<Readonly<Record<AlarmPriority, AlarmCount>>>>();

    protected readonly texts = MAIN_TEXTS.alarms;
    protected readonly priorities = ALARM_PRIORITIES;
    protected readonly link = screenLink('alarms');

    /** The name of the link and what a screen reader hears when it changes: a new alarm on any screen (ADR-0016, rule 4). */
    protected readonly summary = computed(() => {
        const data = this.counts();

        switch (data.state) {
            case 'loading':
            case 'error':
                return MAIN_TEXTS.alarms.unknown;
            case 'result':
                return summaryOf(data.value);
            case 'stale':
                return `${summaryOf(data.value)} ${MAIN_TEXTS.alarms.stale}`;
        }
    });
}

function summaryOf(counts: Readonly<Record<AlarmPriority, AlarmCount>>): string {
    return MAIN_TEXTS.alarms.summary(
        ALARM_PRIORITIES.map((priority) => ({ priority, count: counts[priority].all })),
        ALARM_PRIORITIES.reduce((sum, priority) => sum + counts[priority].unacknowledged, 0),
    );
}
