import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { workstationTime } from '../../../core/time';
import { TIME_DISPLAY, Timestamp, type TimeDisplay } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

/**
 * Says that the SCADA has been out of reach for long. A state, not an event: it cannot be closed and leaves with the
 * link (ADR-0025). Its place in the header is always there, so nothing moves (ADR-0037).
 */
@Component({
    selector: 'hmi-connection-banner',
    imports: [Timestamp],
    templateUrl: './connection-banner.template.html',
    styleUrl: './connection-banner.style.css',
    providers: [{ provide: TIME_DISPLAY, useFactory: (): TimeDisplay => workstationTime() }], // noticed here, read beside the clock (ADR-0023)
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionBanner {
    /** When the link was lost; `null` while there is nothing to say. */
    public readonly since = input.required<Date | null>();
    public readonly retried = output();

    protected readonly texts = MAIN_TEXTS.connectionLost;
}
