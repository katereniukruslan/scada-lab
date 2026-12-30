import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { TIME_FORMAT, type TimeStyle } from '../time-format/time-format';
import { TIMESTAMP_TEXTS } from './timestamp.texts';

@Component({
    selector: 'hmi-timestamp',
    templateUrl: './timestamp.template.html',
    styleUrl: './timestamp.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Timestamp {
    protected readonly timeFormat = inject(TIME_FORMAT);

    public readonly time = input.required<Date | null>();
    public readonly format = input<Extract<TimeStyle, 'time' | 'dateTime'>>('time');

    protected readonly texts = TIMESTAMP_TEXTS;
}
