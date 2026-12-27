import { computed, inject, type Signal } from '@angular/core';

import { ConnectionStore } from '../../../core/channels';
import type { Loadable } from '../../../core/loadable';
import { AlarmsStore } from '../../../domain/alarms';
import { dataStatus } from '../../../pattern/data-status';
import type { StatusMessage } from '../../../ui';
import { ALARMS_TEXTS } from '../alarms.texts';

/** What the Alarms screen says about itself: one message, the first that applies. Call it in an injection context. */
export function alarmsStatus(log: Signal<Loadable<unknown>>): Signal<StatusMessage | null> {
    const store = inject(AlarmsStore);
    const connection = inject(ConnectionStore);

    return computed(() => {
        if (connection.longLostSince() !== null) return null; // the banner in the header says it (ADR-0025)

        return (
            dataStatus(store.alarms(), ALARMS_TEXTS.connecting) ??
            refusal(store.acknowledgeError()) ??
            dataStatus(log(), ALARMS_TEXTS.loadingLog)
        );
    });
}

function refusal(text: string | null): StatusMessage | null {
    return text === null ? null : { level: 'warning', text };
}
