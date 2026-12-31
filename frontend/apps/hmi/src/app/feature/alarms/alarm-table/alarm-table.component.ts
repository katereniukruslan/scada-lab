import { Component, input, output } from '@angular/core';

import type { Loadable } from '../../../core/loadable';
import { needsAcknowledgement, occurrence, type Alarm } from '../../../domain/alarms';
import { Loaded } from '../../../pattern/loadable';
import { injectZoneName } from '../../../pattern/zone-name';
import { Busy, KeepFocus, PriorityMark, Timestamp } from '../../../ui';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, STATE_TEXTS } from '../alarms.texts';

@Component({
    selector: 'hmi-alarm-table',
    imports: [Busy, KeepFocus, Loaded, PriorityMark, Timestamp],
    templateUrl: './alarm-table.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-table.style.css'],
    host: { class: 'hmi-table-frame' },
})
export class AlarmTable {
    public readonly alarms = input.required<Loadable<readonly Alarm[]>>();
    public readonly canAcknowledge = input.required<boolean>();
    public readonly isBusy = input.required<(alarm: Alarm) => boolean>();

    public readonly acknowledged = output<Alarm>();

    protected readonly zone = injectZoneName();
    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly states = STATE_TEXTS;
    protected readonly isWaiting = needsAcknowledgement;
    protected readonly occurrence = occurrence;
}
