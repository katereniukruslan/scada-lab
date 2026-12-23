import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { silentSources, TagStore } from '../../../domain/telemetry';
import { StatusLine, type StatusMessage } from '../../../ui';
import { TELEMETRY_TEXTS } from '../telemetry.texts';

/**
 * The frame of every screen with live data: the status line, then the content. The content is there from the start and
 * shows its structure without values; the frame never hides or replaces it (ADR-0037).
 */
@Component({
    selector: 'hmi-telemetry-frame',
    imports: [StatusLine],
    template: `
        <hmi-status-line [message]="status()" />
        <ng-content />
    `,
    styleUrl: './telemetry-frame.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TelemetryFrame {
    private readonly store = inject(TagStore);

    /** One message, the one that explains the others: values that are not live say nothing new about their sources. */
    protected readonly status = computed((): StatusMessage | null => {
        const error = this.store.error();

        if (error !== null) return { level: 'critical', text: error };
        if (this.store.isLoading()) return { level: 'normal', text: TELEMETRY_TEXTS.connecting };
        if (!this.store.isLive()) return { level: 'warning', text: TELEMETRY_TEXTS.stale };

        // A source with one device needs no line of its own: that device already says it (ADR-0002, D9).
        const lost = silentSources(this.store.tags()).filter(({ devices }) => devices.length > 1);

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
