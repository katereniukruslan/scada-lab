import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

import { ALARM_PARAMS } from '../../../core/navigation';
import { SessionStore } from '../../../domain/access';
import { alarmLogResource, AlarmsStore } from '../../../domain/alarms';
import { loadableMessage } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import type { Message } from '../../../ui';
import { AlarmLog } from '../alarm-log/alarm-log.component';
import { AlarmTable } from '../alarm-table/alarm-table.component';
import { ALARMS_TEXTS } from '../alarms.texts';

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
    private readonly session = inject(SessionStore);

    private readonly address = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

    protected readonly texts = ALARMS_TEXTS;

    /** `null`: the newest page, also for an address with something else than a number. */
    protected readonly before = computed(() => {
        const before = Number(this.address().get(ALARM_PARAMS.before));

        return Number.isSafeInteger(before) && before > 0 ? before : null;
    });
    protected readonly log = alarmLogResource(this.before);

    protected readonly message = computed(
        () =>
            loadableMessage(this.store.alarms(), ALARMS_TEXTS.connecting) ??
            refusal(this.store.acknowledgeError()) ??
            loadableMessage(this.log(), ALARMS_TEXTS.loadingLog),
    );

    protected readonly canAcknowledge = computed(() => this.session.may('alarms.acknowledge'));
    protected readonly isBusy = this.store.isBeingAcknowledged;
}

function refusal(text: string | null): Message | null {
    return text === null ? null : { level: 'warning', text };
}
