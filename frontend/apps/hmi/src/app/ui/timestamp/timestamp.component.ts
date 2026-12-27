import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { TIME_DISPLAY, type TimeStyle } from '../time-display/time-display';
import { TIMESTAMP_TEXTS } from './timestamp.texts';

/** One look for every moment on screen; the title has the date and the zone. */
@Component({
    selector: 'hmi-timestamp',
    templateUrl: './timestamp.template.html',
    styleUrl: './timestamp.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Timestamp {
    protected readonly display = inject(TIME_DISPLAY);

    public readonly time = input.required<Date | null>();
    public readonly format = input<Extract<TimeStyle, 'time' | 'dateTime'>>('time');

    protected readonly texts = TIMESTAMP_TEXTS;
}
