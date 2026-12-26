import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TIMESTAMP_TEXTS } from './timestamp.texts';

const FORMATS = { time: 'HH:mm:ss', 'date-time': 'd MMM, HH:mm:ss' } as const;

/** One look for every moment on screen; the title has the date and the zone. Which zone is ADR-0023. */
@Component({
    selector: 'hmi-timestamp',
    imports: [DatePipe],
    templateUrl: './timestamp.template.html',
    styleUrl: './timestamp.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Timestamp {
    public readonly time = input.required<Date | null>();
    public readonly zone = input.required<'utc' | 'local'>();
    public readonly show = input<keyof typeof FORMATS>('time');

    protected readonly texts = TIMESTAMP_TEXTS;
    protected readonly format = computed(() => FORMATS[this.show()]);
    protected readonly timezone = computed(() => (this.zone() === 'utc' ? 'UTC' : undefined));
}
