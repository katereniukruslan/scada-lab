import { Component, computed, inject } from '@angular/core';

import { Loadable } from '../../../core/loadable';
import { ALARM_PARAMS, PAGE_URL } from '../../../core/navigation';
import { MAY } from '../../../domain/access';
import { alarmLogResource, AlarmsStore } from '../../../domain/alarms';
import { loadableNotice } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import type { Notice } from '../../../ui';
import { AlarmLog } from '../alarm-log/alarm-log.component';
import { AlarmTable } from '../alarm-table/alarm-table.component';
import { alarmView } from '../alarm-view';
import { ALARMS_TEXTS } from '../alarms.texts';

@Component({
    selector: 'hmi-alarms-screen',
    imports: [AlarmLog, AlarmTable, ScreenFrame],
    templateUrl: './alarms-screen.template.html',
    styleUrl: './alarms-screen.style.css',
})
export class AlarmsScreen {
    protected readonly store = inject(AlarmsStore);
    private readonly may = inject(MAY);
    private readonly url = inject(PAGE_URL);

    protected readonly texts = ALARMS_TEXTS;

    protected readonly before = computed(() => {
        const before = Number(this.url.queryParam(ALARM_PARAMS.before));

        return Number.isSafeInteger(before) && before > 0 ? before : null;
    });
    protected readonly log = alarmLogResource(this.before);

    protected readonly notice = computed(
        () =>
            loadableNotice(this.store.alarms(), ALARMS_TEXTS.connecting) ??
            refusal(this.store.acknowledgeError()) ??
            loadableNotice(this.log(), ALARMS_TEXTS.loadingLog),
    );

    protected readonly alarms = computed(() => {
        const permitted = this.may('alarms.acknowledge');

        return Loadable.map(this.store.alarms(), (alarms) =>
            alarms.map((alarm) =>
                alarmView(alarm, {
                    permitted,
                    available: this.store.canAcknowledge(alarm),
                    pending: this.store.isBeingAcknowledged(alarm),
                }),
            ),
        );
    });
}

function refusal(text: string | null): Notice | null {
    return text === null ? null : { level: 'warning', text };
}
