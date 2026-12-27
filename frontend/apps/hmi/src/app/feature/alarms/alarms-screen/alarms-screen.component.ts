import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

import { ALARM_PARAMS } from '../../../core/navigation';
import { alarmLogResource, AlarmsStore } from '../../../domain/alarms';
import { ScreenFrame } from '../../../ui';
import { AlarmLog } from '../alarm-log/alarm-log.component';
import { AlarmTable } from '../alarm-table/alarm-table.component';
import { ALARMS_TEXTS } from '../alarms.texts';
import { alarmsStatus } from './alarms-status';

/** The alarms as they are now, and what happened before. */
@Component({
    selector: 'hmi-alarms-screen',
    imports: [AlarmLog, AlarmTable, ScreenFrame],
    templateUrl: './alarms-screen.template.html',
    styleUrl: './alarms-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlarmsScreen {
    protected readonly store = inject(AlarmsStore);

    private readonly address = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

    protected readonly texts = ALARMS_TEXTS;

    /** `null`: the newest page, also for an address with something else than a number. */
    protected readonly before = computed(() => {
        const before = Number(this.address().get(ALARM_PARAMS.before));

        return Number.isSafeInteger(before) && before > 0 ? before : null;
    });
    protected readonly log = alarmLogResource(this.before);

    protected readonly status = alarmsStatus(this.log);

    protected readonly isBusy = this.store.isBeingAcknowledged;
}
