import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import type { Loadable } from '../../../core/loadable';
import { needsAcknowledgement, type Alarm } from '../../../domain/alarms';
import { PriorityMark, TIME_DISPLAY, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, STATE_TEXTS } from '../alarms.texts';

@Component({
    selector: 'hmi-alarm-table',
    imports: [PriorityMark, Timestamp],
    templateUrl: './alarm-table.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-table.style.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmTable {
    private readonly display = inject(TIME_DISPLAY);

    public readonly alarms = input.required<Loadable<readonly Alarm[]>>();
    /** Its acknowledgement is on its way. */
    public readonly isBusy = input.required<(alarm: Alarm) => boolean>();

    public readonly acknowledged = output<Alarm>();

    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly states = STATE_TEXTS;
    protected readonly isWaiting = needsAcknowledgement;

    protected zone(): string {
        return this.display.zoneName(new Date());
    }
}
