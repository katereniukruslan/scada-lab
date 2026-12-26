import { computed, inject, type Signal } from '@angular/core';

import { ConnectionStore } from '../../core/channels';
import { silentSources, TelemetryStore } from '../../domain/telemetry';
import type { StatusMessage } from '../../ui';
import { TELEMETRY_TEXTS } from './telemetry.texts';

/**
 * What a screen with live data says about them. One message, the one that explains the others: values that are not live
 * say nothing new about their sources. None while the banner in the header says it (ADR-0025). Call it in an injection context.
 */
export function telemetryStatus(): Signal<StatusMessage | null> {
    const store = inject(TelemetryStore);
    const connection = inject(ConnectionStore);

    return computed(() => {
        if (connection.longLostSince() !== null) return null;
        const error = store.error();

        if (error !== null) return { level: 'critical', text: error };
        if (store.isLoading() && !store.hasData()) return { level: 'normal', text: TELEMETRY_TEXTS.connecting };
        if (!store.isLive()) return { level: 'warning', text: TELEMETRY_TEXTS.stale };

        // A source with one device needs no line of its own: that device already says it (ADR-0002, D9).
        const lost = silentSources(store.tags()).filter(({ devices }) => devices.length > 1);

        return lost.length === 0
            ? null
            : {
                  level: 'critical',
                  text: lost
                      .map(({ source, devices }) => TELEMETRY_TEXTS.sourceSilent(source, devices.length))
                      .join(' '),
              };
    });
}
