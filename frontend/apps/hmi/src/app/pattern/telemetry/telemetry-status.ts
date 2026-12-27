import { computed, inject, type Signal } from '@angular/core';

import { ConnectionStore } from '../../core/channels';
import { silentSources, TelemetryStore, unreliableDevices } from '../../domain/telemetry';
import type { StatusMessage } from '../../ui';
import { dataStatus } from '../data-status';
import { TELEMETRY_TEXTS } from './telemetry.texts';

/**
 * What a screen with live data says about them. One message, the one that explains the others: values that are not live
 * say nothing new about their sources, and a silent source nothing new about its devices. A screen reader hears of a lost
 * quality only here (ADR-0016, rule 4), so the text names devices, never values. None while the banner in the header says it (ADR-0025). Call it in an injection context.
 */
export function telemetryStatus(): Signal<StatusMessage | null> {
    const store = inject(TelemetryStore);
    const connection = inject(ConnectionStore);

    return computed(() => {
        if (connection.longLostSince() !== null) return null;
        const data = store.data();

        if (data.state !== 'result') return dataStatus(data, TELEMETRY_TEXTS.connecting);
        const { tags } = data.value;

        // A source with one device is not named: the device itself is, below (ADR-0002, D9 and H6).
        const lost = silentSources(tags).filter(({ devices }) => devices.length > 1);

        const explained = new Set(lost.flatMap(({ devices }) => devices));
        const unreliable = unreliableDevices(tags).filter(({ device }) => !explained.has(device));
        const texts = lost.map(({ source, devices }) => TELEMETRY_TEXTS.sourceSilent(source, devices.length));

        if (unreliable.length > 0) texts.push(TELEMETRY_TEXTS.unreliable(unreliable.map(({ device }) => device)));
        if (texts.length === 0) return null;
        const isCritical = lost.length > 0 || unreliable.some(({ quality }) => quality === 'Bad');

        return { level: isCritical ? 'critical' : 'warning', text: texts.join(' ') };
    });
}
