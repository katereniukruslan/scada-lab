import { Component, input, output, signal } from '@angular/core';

import type { Loadable } from '../../../core/loadable';
import type { Alarm } from '../../../domain/alarms';
import { Loaded } from '../../../pattern/loadable';
import { injectZoneName } from '../../../pattern/zone-name';
import { Busy, GuardedClick, KeepFocus, PriorityMark, Timestamp } from '../../../ui';
import type { AlarmView } from '../alarm-view';
import { ALARMS_TEXTS, CONDITION_TEXTS, PRIORITY_TEXTS, STATE_TEXTS } from '../alarms.texts';

@Component({
    selector: 'hmi-alarm-table',
    imports: [Busy, GuardedClick, KeepFocus, Loaded, PriorityMark, Timestamp],
    templateUrl: './alarm-table.template.html',
    styleUrls: ['../alarms-table.style.css', './alarm-table.style.css'],
    host: { class: 'hmi-table-frame' },
})
export class AlarmTable {
    public readonly alarms = input.required<Loadable<readonly AlarmView[]>>();

    public readonly acknowledged = output<Alarm>();

    protected readonly zone = injectZoneName();
    protected readonly texts = ALARMS_TEXTS;
    protected readonly priorities = PRIORITY_TEXTS;
    protected readonly conditions = CONDITION_TEXTS;
    protected readonly states = STATE_TEXTS;
    protected readonly reviewTarget = signal(false);

    protected acknowledge(alarm: Alarm): void {
        this.reviewTarget.set(false);
        this.acknowledged.emit(alarm);
    }
}
