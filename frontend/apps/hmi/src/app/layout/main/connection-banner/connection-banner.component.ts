import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Timestamp } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

@Component({
    selector: 'hmi-connection-banner',
    imports: [Timestamp],
    templateUrl: './connection-banner.template.html',
    styleUrl: './connection-banner.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionBanner {
    public readonly since = input.required<Date | null>();
    public readonly retried = output();

    protected readonly texts = MAIN_TEXTS.connectionLost;
}
