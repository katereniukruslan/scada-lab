import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { lastKnownOr, mapLoadable, type Loadable } from '../../../core/loadable';
import { screenLink } from '../../../core/navigation';
import { ALARM_PRIORITIES, type AlarmCount, type AlarmPriority } from '../../../domain/alarms';
import { PriorityMark } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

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

    protected readonly summary = computed(() => {
        const text = lastKnownOr(mapLoadable(this.counts(), summaryOf), this.texts.unknown);

        return this.counts().state === 'stale' ? `${text} ${this.texts.stale}` : text;
    });
}

function summaryOf(counts: Readonly<Record<AlarmPriority, AlarmCount>>): string {
    return MAIN_TEXTS.alarms.summary(
        ALARM_PRIORITIES.map((priority) => ({ priority, count: counts[priority].all })),
        ALARM_PRIORITIES.reduce((sum, priority) => sum + counts[priority].unacknowledged, 0),
    );
}
