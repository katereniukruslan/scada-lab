import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Loadable } from '../../../core/loadable';
import { needsAcknowledgement, type Alarm } from '../../../domain/alarms';
import { Loaded } from '../../../pattern/data-status';
import { injectZoneName, PriorityMark, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, STATE_TEXTS } from '../alarms.texts';

@Component({
    selector: 'hmi-alarm-table',
    imports: [Loaded, PriorityMark, Timestamp],
    templateUrl: './alarm-table.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-table.style.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmTable {
    public readonly alarms = input.required<Loadable<readonly Alarm[]>>();
    /** Without the permission there is no button. */
    public readonly canAcknowledge = input.required<boolean>();
    /** Its acknowledgement is on its way. */
    public readonly isBusy = input.required<(alarm: Alarm) => boolean>();

    public readonly acknowledged = output<Alarm>();

    protected readonly zone = injectZoneName();
    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly states = STATE_TEXTS;
    protected readonly isWaiting = needsAcknowledgement;
}
